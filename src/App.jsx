import { useEffect, useRef, useState } from "react";
import "./App.css";
import { Bar, Doughnut, Line } from "react-chartjs-2";
import "chart.js/auto";
import confetti from "canvas-confetti";

import { initializeApp } from "firebase/app";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  setDoc,
} from "firebase/firestore";
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyCfvEi0D91Yq5Pf-38cylkqJFBFwWWk5iI",
  authDomain: "daily-tracker-a2198.firebaseapp.com",
  projectId: "daily-tracker-a2198",
  storageBucket: "daily-tracker-a2198.firebasestorage.app",
  messagingSenderId: "370502847444",
  appId: "1:370502847444:web:3edabb159ce4907bf02441",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);
const provider = new GoogleAuthProvider();

const STORAGE_KEYS = {
  profile: "habit-tracker-profile",
  months: "habit-tracker-months",
  history: "habit-tracker-history",
  reminderLog: "habit-tracker-reminder-log",
  assistantChat: "habit-tracker-assistant-chat",
  assistantActivity: "habit-tracker-assistant-activity",
  assistantConfig: "habit-tracker-assistant-config",
};

const monthNames = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const categoryStyles = {
  Mind: { color: "#6b6f9f", badge: "#ebe9ff" },
  Health: { color: "#58745d", badge: "#e7f4e8" },
  Work: { color: "#876241", badge: "#f4eadf" },
  Lifestyle: { color: "#8b5c72", badge: "#fae8f0" },
};

const defaultHabits = [
  {
    id: "wake-up",
    name: "Wake up at 06:00",
    icon: "Sun",
    category: "Lifestyle",
    color: "#8b5c72",
    difficulty: "Medium",
  },
  {
    id: "meditation",
    name: "Meditation",
    icon: "Calm",
    category: "Mind",
    color: "#6b6f9f",
    difficulty: "Easy",
  },
  {
    id: "gym",
    name: "Gym",
    icon: "Lift",
    category: "Health",
    color: "#58745d",
    difficulty: "Medium",
  },
  {
    id: "cold-shower",
    name: "Cold shower",
    icon: "Cold",
    category: "Health",
    color: "#58745d",
    difficulty: "Hard",
  },
  {
    id: "deep-work",
    name: "Deep work",
    icon: "Focus",
    category: "Work",
    color: "#876241",
    difficulty: "Hard",
  },
  {
    id: "read",
    name: "Read 10 pages",
    icon: "Read",
    category: "Mind",
    color: "#6b6f9f",
    difficulty: "Easy",
  },
  {
    id: "learn",
    name: "Learn a skill",
    icon: "Skill",
    category: "Work",
    color: "#876241",
    difficulty: "Medium",
  },
  {
    id: "no-sugar",
    name: "No sugar",
    icon: "Food",
    category: "Health",
    color: "#58745d",
    difficulty: "Medium",
  },
  {
    id: "social-limit",
    name: "1h social media",
    icon: "Phone",
    category: "Lifestyle",
    color: "#8b5c72",
    difficulty: "Hard",
  },
  {
    id: "sleep",
    name: "Sleep before 11:00",
    icon: "Rest",
    category: "Lifestyle",
    color: "#8b5c72",
    difficulty: "Medium",
  },
];

const emptyProjects = () =>
  Array.from({ length: 4 }, () => ({ name: "", progress: 0 }));

const emptyMonthState = () => ({
  data: {},
  projects: emptyProjects(),
  mood: "Focused",
  motivation: "Small steps still count.",
  journal: "",
});

const makeHabitId = (name) =>
  `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;

const getMonthKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

const getCategoryStyle = (category) =>
  categoryStyles[category] || { color: "#7f7464", badge: "#f1ece4" };

const readStorage = (key, fallback) => {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const writeStorage = (key, value) => {
  window.localStorage.setItem(key, JSON.stringify(value));
};

const normalizeHabit = (habit) => {
  const fallbackStyle = getCategoryStyle(habit.category || "Lifestyle");
  return {
    difficulty: "Medium",
    category: "Lifestyle",
    icon: "Habit",
    ...habit,
    color: habit.color || fallbackStyle.color,
  };
};

const syncMonthData = (habits, existingData, daysInMonth) => {
  const nextData = {};

  habits.forEach((habit) => {
    const existingRow = existingData?.[habit.id] || [];
    nextData[habit.id] = Array.from(
      { length: daysInMonth },
      (_, index) => Boolean(existingRow[index])
    );
  });

  return nextData;
};

const getHabitCurrentStreak = (habitId, data) => {
  const row = data[habitId] || [];
  let streak = 0;
  for (let index = row.length - 1; index >= 0; index -= 1) {
    if (!row[index]) {
      break;
    }
    streak += 1;
  }
  return streak;
};

const buildSummary = (habits, data, daysInMonth) => {
  const safeData = syncMonthData(habits, data, daysInMonth);
  const dailyTotals = Array.from({ length: daysInMonth }, (_, dayIndex) =>
    habits.reduce(
      (count, habit) => count + (safeData[habit.id]?.[dayIndex] ? 1 : 0),
      0
    )
  );

  const habitStats = habits.map((habit) => {
    const completed = safeData[habit.id]?.filter(Boolean).length || 0;
    const rate = daysInMonth === 0 ? 0 : Math.round((completed / daysInMonth) * 100);
    const currentStreak = getHabitCurrentStreak(habit.id, safeData);

    return {
      id: habit.id,
      name: habit.name,
      icon: habit.icon,
      category: habit.category,
      difficulty: habit.difficulty,
      color: habit.color,
      completed,
      missed: daysInMonth - completed,
      rate,
      currentStreak,
    };
  });

  const weeklyTotals = [];
  for (let weekStart = 0; weekStart < daysInMonth; weekStart += 7) {
    weeklyTotals.push(
      dailyTotals
        .slice(weekStart, weekStart + 7)
        .reduce((sum, value) => sum + value, 0)
    );
  }

  const goal = habits.length * daysInMonth;
  const completed = dailyTotals.reduce((sum, value) => sum + value, 0);
  const left = Math.max(goal - completed, 0);
  const completionRate = goal === 0 ? 0 : Math.round((completed / goal) * 100);
  const perfectDays = dailyTotals.filter((value) => value === habits.length).length;
  const activeDays = dailyTotals.filter((value) => value > 0).length;
  const focusScore =
    habits.length === 0
      ? 0
      : Math.round(
          completionRate * 0.55 +
            (activeDays / Math.max(daysInMonth, 1)) * 25 +
            (perfectDays / Math.max(daysInMonth, 1)) * 20
        );

  const categoryStats = Object.values(
    habits.reduce((accumulator, habit) => {
      const bucket =
        accumulator[habit.category] ||
        {
          category: habit.category,
          completed: 0,
          goal: 0,
          color: habit.color,
        };

      bucket.goal += daysInMonth;
      bucket.completed += safeData[habit.id]?.filter(Boolean).length || 0;
      accumulator[habit.category] = bucket;
      return accumulator;
    }, {})
  ).map((item) => ({
    ...item,
    rate: item.goal === 0 ? 0 : Math.round((item.completed / item.goal) * 100),
  }));

  const sortedHabits = [...habitStats].sort((leftHabit, rightHabit) => {
    if (rightHabit.rate !== leftHabit.rate) {
      return rightHabit.rate - leftHabit.rate;
    }
    return rightHabit.completed - leftHabit.completed;
  });

  const bestHabit = sortedHabits[0] || null;
  const weakestHabit = [...sortedHabits].reverse()[0] || null;
  const averagePerDay =
    daysInMonth === 0 ? 0 : Number((completed / Math.max(daysInMonth, 1)).toFixed(1));
  const projectedCompletion = Math.min(
    goal,
    Math.round(averagePerDay * daysInMonth)
  );

  return {
    goal,
    completed,
    left,
    completionRate,
    dailyTotals,
    weeklyTotals,
    perfectDays,
    activeDays,
    averagePerDay,
    projectedCompletion,
    focusScore,
    habitStats,
    topHabits: sortedHabits.slice(0, 5),
    bestHabit,
    weakestHabit,
    categoryStats,
  };
};

const getInitialMonthState = (habits) => {
  const now = new Date();
  const monthKey = getMonthKey(now);
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const storedMonths = readStorage(STORAGE_KEYS.months, {});
  const initialMonth = storedMonths[monthKey] || emptyMonthState();

  return {
    data: syncMonthData(habits, initialMonth.data, daysInMonth),
    projects: initialMonth.projects?.length ? initialMonth.projects : emptyProjects(),
    mood: initialMonth.mood || "Focused",
    motivation: initialMonth.motivation || "Small steps still count.",
    journal: initialMonth.journal || "",
  };
};

const createAssistantMessage = (role, text) => ({
  id: `${role}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  role,
  text,
  createdAt: new Date().toISOString(),
});

const extractResponseText = (response) => {
  const outputItems = response?.output || [];
  const collected = outputItems
    .flatMap((item) => item.content || [])
    .filter((item) => item.type === "output_text")
    .map((item) => item.text)
    .join("\n")
    .trim();

  return collected || response?.output_text || "";
};

const envApiKey = import.meta.env.VITE_OPENAI_API_KEY || "";
const envAssistantModel = import.meta.env.VITE_OPENAI_MODEL || "gpt-4.1";

const buildCodexReply = (message, context) => {
  const lowered = message.toLowerCase();
  const recentActivity = context.recentActivity[0] || "No recent activity yet.";
  const bestHabit = context.summary.bestHabit?.name || "none yet";
  const weakestHabit = context.summary.weakestHabit?.name || "none yet";

  if (lowered.includes("summary") || lowered.includes("progress")) {
    return `You are at ${context.summary.completionRate}% completion this month with ${context.summary.completed} check-ins. Your strongest habit is ${bestHabit}, and the one needing the most support is ${weakestHabit}.`;
  }

  if (lowered.includes("streak")) {
    return `Your overall streak is ${context.streak} days. The strongest current habit streak belongs to ${
      context.summary.topHabits[0]?.name || "your top habit"
    } with ${context.summary.topHabits[0]?.currentStreak || 0} days.`;
  }

  if (lowered.includes("habit") || lowered.includes("add") || lowered.includes("remove")) {
    return `You currently have ${context.habits.length} habits across ${context.categoryCount} categories. I would keep the list focused, strengthen ${weakestHabit}, and only add a new habit if it has a clear time cue.`;
  }

  if (lowered.includes("focus") || lowered.includes("score")) {
    return `Your focus score is ${context.summary.focusScore}. It comes from consistency, active days, and perfect days. A quick way to raise it is to improve ${weakestHabit} while keeping ${bestHabit} stable.`;
  }

  if (
    lowered.includes("what should i do") ||
    lowered.includes("next") ||
    lowered.includes("plan") ||
    lowered.includes("improve")
  ) {
    return `My recommendation: keep ${bestHabit} steady, work on ${weakestHabit} first, and aim for one more perfect day this week. Your latest activity was "${recentActivity}".`;
  }

  return `I’m tracking your habits, progress, and recent actions in real time. Right now you’re at ${context.summary.completionRate}% completion, your focus score is ${context.summary.focusScore}, and the latest activity I saw was "${recentActivity}".`;
};

export default function App() {
  const storedProfile = readStorage(STORAGE_KEYS.profile, null);
  const storedAssistantConfig = readStorage(STORAGE_KEYS.assistantConfig, null);
  const initialHabits = (storedProfile?.habits?.length
    ? storedProfile.habits
    : defaultHabits
  ).map(normalizeHabit);
  const initialMonth = getInitialMonthState(initialHabits);

  const [user, setUser] = useState(null);
  const [showLogin, setShowLogin] = useState(false);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [tab, setTab] = useState("home");
  const [saveMessage, setSaveMessage] = useState("Saved locally");
  const prevCompletionRateRef = useRef(0);
  const habitsRef = useRef(initialHabits);

  const [habits, setHabits] = useState(initialHabits);
  const [data, setData] = useState(initialMonth.data);
  const [projects, setProjects] = useState(initialMonth.projects);
  const [history, setHistory] = useState(() =>
    readStorage(STORAGE_KEYS.history, {})
  );
  const [assistantMessages, setAssistantMessages] = useState(() => {
    const savedMessages = readStorage(STORAGE_KEYS.assistantChat, null);
    return savedMessages?.length
      ? savedMessages
      : [
          createAssistantMessage(
            "assistant",
            "I’m Codex. I track your habit activity, remember recent changes, and can answer questions about your progress in real time."
          ),
        ];
  });
  const [assistantInput, setAssistantInput] = useState("");
  const [activityLog, setActivityLog] = useState(() =>
    readStorage(STORAGE_KEYS.assistantActivity, [])
  );
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantBusy, setAssistantBusy] = useState(false);
  const [assistantError, setAssistantError] = useState("");
  const [assistantApiKey, setAssistantApiKey] = useState(
    storedAssistantConfig?.apiKey || envApiKey
  );
  const [assistantModel, setAssistantModel] = useState(
    storedAssistantConfig?.model || envAssistantModel
  );

  const [habitName, setHabitName] = useState("");
  const [habitIcon, setHabitIcon] = useState("");
  const [habitCategory, setHabitCategory] = useState("Mind");
  const [habitDifficulty, setHabitDifficulty] = useState("Medium");
  const [habitSearch, setHabitSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [sortMode, setSortMode] = useState("manual");

  const [mood, setMood] = useState(initialMonth.mood);
  const [motivation, setMotivation] = useState(initialMonth.motivation);
  const [journal, setJournal] = useState(initialMonth.journal);

  const [reminderEnabled, setReminderEnabled] = useState(() =>
    Boolean(storedProfile?.reminders?.enabled)
  );
  const [reminderTime, setReminderTime] = useState(
    storedProfile?.reminders?.time || "20:00"
  );
  const [reminderMessage, setReminderMessage] = useState(
    storedProfile?.reminders?.message || "Time to update your habit tracker."
  );

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const currentMonthKey = getMonthKey(currentDate);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const days = Array.from({ length: daysInMonth }, (_, index) => index);
  const todayKey = getMonthKey(new Date());
  const isCurrentMonth = currentMonthKey === todayKey;
  const todayIndex = new Date().getDate() - 1;
  const categoryOptions = ["All", ...Object.keys(categoryStyles)];

  const logActivity = (text, type = "update") => {
    const entry = {
      id: `${type}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      text,
      createdAt: new Date().toISOString(),
    };

    setActivityLog((previous) => [entry, ...previous].slice(0, 40));
  };

  useEffect(() => {
    habitsRef.current = habits;
  }, [habits]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.assistantChat, assistantMessages);
  }, [assistantMessages]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.assistantActivity, activityLog);
  }, [activityLog]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.assistantConfig, {
      apiKey: assistantApiKey,
      model: assistantModel,
    });
  }, [assistantApiKey, assistantModel]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
    });

    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }

    return unsubscribe;
  }, []);

  const applyMonthState = (nextDate, nextHabits = habits) => {
    const nextMonthKey = getMonthKey(nextDate);
    const nextDaysInMonth = new Date(
      nextDate.getFullYear(),
      nextDate.getMonth() + 1,
      0
    ).getDate();
    const storedMonths = readStorage(STORAGE_KEYS.months, {});
    const monthState = storedMonths[nextMonthKey] || emptyMonthState();

    setCurrentDate(nextDate);
    setData(syncMonthData(nextHabits, monthState.data, nextDaysInMonth));
    setProjects(monthState.projects?.length ? monthState.projects : emptyProjects());
    setMood(monthState.mood || "Focused");
    setMotivation(monthState.motivation || "Small steps still count.");
    setJournal(monthState.journal || "");
    logActivity(
      `Switched to ${monthNames[nextDate.getMonth()]} ${nextDate.getFullYear()}.`,
      "navigation"
    );
  };

  useEffect(() => {
    if (!user) {
      return;
    }

    let active = true;

    const loadRemote = async () => {
      try {
        const profileSnap = await getDoc(doc(db, "users", user.uid, "profile", "config"));
        if (!active) {
          return;
        }

        const remoteProfile = profileSnap.exists() ? profileSnap.data() : null;
        const remoteHabits =
          remoteProfile?.habits?.length
            ? remoteProfile.habits.map(normalizeHabit)
            : habitsRef.current;

        if (remoteProfile) {
          if (remoteProfile.habits?.length) {
            setHabits(remoteHabits);
          }

          if (remoteProfile.reminders) {
            setReminderEnabled(Boolean(remoteProfile.reminders.enabled));
            setReminderTime(remoteProfile.reminders.time || "20:00");
            setReminderMessage(
              remoteProfile.reminders.message || "Time to update your habit tracker."
            );
          }
        }

        const monthSnap = await getDoc(doc(db, "users", user.uid, "months", currentMonthKey));
        if (active && monthSnap.exists()) {
          const remoteMonth = monthSnap.data();
          setData(syncMonthData(remoteHabits, remoteMonth.data, daysInMonth));
          setProjects(
            remoteMonth.projects?.length ? remoteMonth.projects : emptyProjects()
          );
          setMood(remoteMonth.mood || "Focused");
          setMotivation(remoteMonth.motivation || "Small steps still count.");
          setJournal(remoteMonth.journal || "");
        }

        const historySnap = await getDocs(collection(db, "users", user.uid, "history"));
        if (!active) {
          return;
        }

        const remoteHistory = {};
        historySnap.forEach((entry) => {
          remoteHistory[entry.id] = entry.data();
        });

        setHistory((previous) => ({ ...previous, ...remoteHistory }));
      } catch {
        setSaveMessage("Using local data");
      }
    };

    loadRemote();

    return () => {
      active = false;
    };
  }, [user, currentMonthKey, daysInMonth]);

  const summary = buildSummary(habits, data, daysInMonth);
  const displayHistory = {
    ...history,
    [currentMonthKey]: {
      ...summary,
      label: `${monthNames[month]} ${year}`,
      month: month + 1,
      year,
    },
  };

  const streak = (() => {
    if (!isCurrentMonth) {
      return 0;
    }

    let total = 0;
    for (let dayIndex = todayIndex; dayIndex >= 0; dayIndex -= 1) {
      const anyComplete = habits.some((habit) => data[habit.id]?.[dayIndex]);
      if (!anyComplete) {
        break;
      }
      total += 1;
    }
    return total;
  })();

  const filteredHabitStats = summary.habitStats
    .filter((habit) => {
      const matchesCategory =
        categoryFilter === "All" || habit.category === categoryFilter;
      const term = habitSearch.trim().toLowerCase();
      const matchesSearch =
        !term ||
        habit.name.toLowerCase().includes(term) ||
        habit.icon.toLowerCase().includes(term);

      return matchesCategory && matchesSearch;
    })
    .sort((leftHabit, rightHabit) => {
      if (sortMode === "best") {
        return rightHabit.rate - leftHabit.rate;
      }
      if (sortMode === "streak") {
        return rightHabit.currentStreak - leftHabit.currentStreak;
      }
      if (sortMode === "category") {
        return leftHabit.category.localeCompare(rightHabit.category);
      }
      return habits.findIndex((habit) => habit.id === leftHabit.id) -
        habits.findIndex((habit) => habit.id === rightHabit.id);
    });

  const filteredHabits = filteredHabitStats
    .map((stat) => habits.find((habit) => habit.id === stat.id))
    .filter(Boolean);

  const categoryBreakdown = summary.categoryStats.length
    ? summary.categoryStats
    : Object.keys(categoryStyles).map((category) => ({
        category,
        completed: 0,
        goal: 0,
        rate: 0,
        color: getCategoryStyle(category).color,
      }));

  const progressInsights = [
    summary.bestHabit
      ? `${summary.bestHabit.name} is your strongest habit right now.`
      : "Start tracking to unlock stronger insight cards.",
    summary.weakestHabit
      ? `${summary.weakestHabit.name} needs the most support this month.`
      : "Add a few habits to compare patterns.",
    `${summary.perfectDays} perfect days and ${summary.activeDays} active days so far.`,
    `Your focus score is ${summary.focusScore}, based on consistency and follow-through.`,
  ];

  const historyEntries = Object.entries(displayHistory)
    .sort(([leftKey], [rightKey]) => leftKey.localeCompare(rightKey))
    .slice(-6);
  const historyLabels = historyEntries.map(([, value]) => value.label || "");
  const historyCompletion = historyEntries.map(
    ([, value]) => value.completionRate || 0
  );
  const historyFocus = historyEntries.map(([, value]) => value.focusScore || 0);
  const historyCompleted = historyEntries.map(([, value]) => value.completed || 0);

  useEffect(() => {
    if (
      summary.completionRate > prevCompletionRateRef.current &&
      summary.completionRate > 0
    ) {
      confetti({
        particleCount: 120,
        spread: 70,
        origin: { y: 0.58 },
        colors: ["#d2a85a", "#6b6f9f", "#58745d"],
      });
    }

    prevCompletionRateRef.current = summary.completionRate;
  }, [summary.completionRate]);

  useEffect(() => {
    const nextMonths = readStorage(STORAGE_KEYS.months, {});
    nextMonths[currentMonthKey] = {
      data,
      projects,
      mood,
      motivation,
      journal,
    };
    writeStorage(STORAGE_KEYS.months, nextMonths);

    const nextProfile = {
      habits,
      reminders: {
        enabled: reminderEnabled,
        time: reminderTime,
        message: reminderMessage,
      },
    };
    writeStorage(STORAGE_KEYS.profile, nextProfile);

    const nextHistory = {
      ...readStorage(STORAGE_KEYS.history, {}),
      [currentMonthKey]: {
        ...summary,
        label: `${monthNames[month]} ${year}`,
        month: month + 1,
        year,
      },
    };
    writeStorage(STORAGE_KEYS.history, nextHistory);
  }, [
    currentMonthKey,
    data,
    habits,
    journal,
    month,
    mood,
    motivation,
    projects,
    reminderEnabled,
    reminderMessage,
    reminderTime,
    summary,
    year,
  ]);

  useEffect(() => {
    if (!reminderEnabled || !("Notification" in window)) {
      return undefined;
    }

    const tick = () => {
      const now = new Date();
      const timeValue = `${String(now.getHours()).padStart(2, "0")}:${String(
        now.getMinutes()
      ).padStart(2, "0")}`;

      if (timeValue !== reminderTime) {
        return;
      }

      const reminderLog = readStorage(STORAGE_KEYS.reminderLog, {});
      const dateKey = now.toISOString().slice(0, 10);

      if (reminderLog[dateKey] === reminderTime) {
        return;
      }

      if (Notification.permission === "granted") {
        new Notification("Habit Tracker", {
          body: reminderMessage,
        });
      }

      reminderLog[dateKey] = reminderTime;
      writeStorage(STORAGE_KEYS.reminderLog, reminderLog);
      logActivity(`Reminder fired at ${reminderTime}.`, "reminder");
    };

    tick();
    const intervalId = window.setInterval(tick, 30000);
    return () => window.clearInterval(intervalId);
  }, [reminderEnabled, reminderMessage, reminderTime]);

  const saveData = async () => {
    const monthPayload = {
      data,
      projects,
      mood,
      motivation,
      journal,
      updatedAt: new Date().toISOString(),
    };

    const historyPayload = {
      ...summary,
      label: `${monthNames[month]} ${year}`,
      month: month + 1,
      year,
      updatedAt: new Date().toISOString(),
    };

    if (!user) {
      setShowLogin(true);
      setSaveMessage("Saved locally. Login to sync online.");
      logActivity("Saved locally and prompted login for cloud sync.", "save");
      return;
    }

    try {
      await setDoc(doc(db, "users", user.uid, "profile", "config"), {
        habits,
        reminders: {
          enabled: reminderEnabled,
          time: reminderTime,
          message: reminderMessage,
        },
      });

      await setDoc(doc(db, "users", user.uid, "months", currentMonthKey), monthPayload);
      await setDoc(doc(db, "users", user.uid, "history", currentMonthKey), historyPayload);
      setSaveMessage("Synced to Firebase");
      logActivity("Synced tracker data to Firebase.", "save");
    } catch {
      setSaveMessage("Could not sync. Local save kept.");
      logActivity("Sync failed, local data was kept.", "save");
    }
  };

  const toggleHabitDay = (habitId, dayIndex) => {
    setData((previous) => {
      const next = syncMonthData(habits, previous, daysInMonth);
      next[habitId][dayIndex] = !next[habitId][dayIndex];
      const habit = habits.find((item) => item.id === habitId);
      logActivity(
        `${next[habitId][dayIndex] ? "Checked" : "Unchecked"} ${habit?.name || "habit"} for day ${dayIndex + 1}.`,
        "habit"
      );
      return next;
    });
  };

  const addHabit = () => {
    const trimmedName = habitName.trim();
    if (!trimmedName) {
      return;
    }

    const style = getCategoryStyle(habitCategory);
    const nextHabit = normalizeHabit({
      id: makeHabitId(trimmedName),
      name: trimmedName,
      icon: habitIcon.trim() || "Goal",
      category: habitCategory,
      difficulty: habitDifficulty,
      color: style.color,
    });

    const nextHabits = [...habits, nextHabit];
    setHabits(nextHabits);
    setData((previous) => syncMonthData(nextHabits, previous, daysInMonth));
    setHabitName("");
    setHabitIcon("");
    logActivity(`Added habit "${nextHabit.name}" in ${nextHabit.category}.`, "habit");
  };

  const updateHabit = (habitId, field, value) => {
    setHabits((previous) =>
      previous.map((habit) => {
        if (habit.id !== habitId) {
          return habit;
        }

        if (field === "category") {
          const style = getCategoryStyle(value);
          return normalizeHabit({ ...habit, category: value, color: style.color });
        }

        return normalizeHabit({ ...habit, [field]: value });
      })
    );
  };

  const removeHabit = (habitId) => {
    const nextHabits = habits.filter((habit) => habit.id !== habitId);
    const removedHabit = habits.find((habit) => habit.id === habitId);
    setHabits(nextHabits);
    setData((previous) => syncMonthData(nextHabits, previous, daysInMonth));
    logActivity(`Removed habit "${removedHabit?.name || "Unknown habit"}".`, "habit");
  };

  const updateProject = (index, field, value) => {
    setProjects((previous) =>
      previous.map((project, projectIndex) =>
        projectIndex === index ? { ...project, [field]: value } : project
      )
    );
  };

  const handleAssistantSubmit = async () => {
    const trimmedMessage = assistantInput.trim();
    if (!trimmedMessage) {
      return;
    }

    const userMessage = createAssistantMessage("user", trimmedMessage);
    setAssistantInput("");
    setAssistantError("");
    setAssistantMessages((previous) => [...previous, userMessage]);
    logActivity(`Asked Codex: "${trimmedMessage}"`, "assistant");

    const localFallback = buildCodexReply(trimmedMessage, {
      summary,
      streak,
      habits,
      categoryCount: new Set(habits.map((habit) => habit.category)).size,
      recentActivity: activityLog.map((entry) => entry.text).slice(0, 5),
    });

    if (!assistantApiKey.trim()) {
      setAssistantMessages((previous) => [
        ...previous,
        createAssistantMessage(
          "assistant",
          `${localFallback} Add your OpenAI API key in the assistant settings to enable external AI replies.`
        ),
      ]);
      return;
    }

    setAssistantBusy(true);

    try {
      const contextText = [
        `Month: ${monthNames[month]} ${year}`,
        `Completion rate: ${summary.completionRate}%`,
        `Completed: ${summary.completed}/${summary.goal}`,
        `Focus score: ${summary.focusScore}`,
        `Overall streak: ${streak}`,
        `Best habit: ${summary.bestHabit?.name || "none"}`,
        `Weakest habit: ${summary.weakestHabit?.name || "none"}`,
        `Recent activity: ${
          activityLog.slice(0, 8).map((entry) => entry.text).join(" | ") || "none"
        }`,
      ].join("\n");

      const recentConversation = assistantMessages
        .slice(-8)
        .map((message) => `${message.role === "assistant" ? "Codex" : "User"}: ${message.text}`)
        .join("\n");

      const body = {
        model: assistantModel,
        input: [
          {
            role: "user",
            content: [
              {
                type: "input_text",
                text: `You are Codex, a supportive high-quality productivity assistant embedded in a habit tracker app. Use the app context below to answer clearly, practically, and intelligently. When useful, identify patterns, suggest the best next action, and keep the reply concise.\n\nApp context:\n${contextText}\n\nRecent conversation:\n${recentConversation || "No previous conversation."}\n\nUser message: ${trimmedMessage}`,
              },
            ],
          },
        ],
        instructions:
          "Be concise, warm, practical, and helpful. Use the provided tracker context. If the user asks what to do next, give focused actionable guidance with 2-4 specific next steps.",
        store: false,
      };

      const response = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${assistantApiKey.trim()}`,
        },
        body: JSON.stringify(body),
      });

      const responseData = await response.json();

      if (!response.ok) {
        throw new Error(responseData?.error?.message || "Assistant request failed.");
      }

      const replyText =
        extractResponseText(responseData) ||
        "I received your message, but the assistant returned an empty response.";

      setAssistantMessages((previous) => [
        ...previous,
        createAssistantMessage("assistant", replyText),
      ]);
      logActivity("Codex replied using external AI.", "assistant");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      setAssistantError(errorMessage);
      setAssistantMessages((previous) => [
        ...previous,
        createAssistantMessage(
          "assistant",
          `${localFallback} External AI was unavailable just now: ${errorMessage}`
        ),
      ]);
      logActivity(`Codex API error: ${errorMessage}`, "assistant");
    } finally {
      setAssistantBusy(false);
    }
  };

  return (
    <div className="app-shell">
      <div className="ambient-waves" aria-hidden="true">
        <span className="wave wave-one" />
        <span className="wave wave-two" />
        <span className="wave wave-three" />
      </div>
      <header className="topbar">
        <div>
          <p className="eyebrow">Mindform tracker</p>
          <h1>Habit Tracker</h1>
          <p className="topbar-meta">
            {monthNames[month]} {year} · {summary.completed}/{summary.goal} done ·{" "}
            {streak} day streak
          </p>
        </div>

        <div className="topbar-actions">
          <span className="status-pill">{saveMessage}</span>
          <button className="ghost-button" onClick={saveData}>
            Save
          </button>
          {user ? (
            <button className="ghost-button" onClick={() => signOut(auth)}>
              Logout
            </button>
          ) : (
            <button className="ghost-button" onClick={() => setShowLogin(true)}>
              Login
            </button>
          )}
        </div>
      </header>

      <nav className="tabbar">
        <button
          className={tab === "home" ? "tab-active" : ""}
          onClick={() => setTab("home")}
        >
          Dashboard
        </button>
        <button
          className={tab === "analytics" ? "tab-active" : ""}
          onClick={() => setTab("analytics")}
        >
          Analytics
        </button>
        <button
          className={tab === "projects" ? "tab-active" : ""}
          onClick={() => setTab("projects")}
        >
          Projects
        </button>
      </nav>

      {tab === "home" && (
        <div className="dashboard-layout">
          <aside className="sidebar-column">
            <section className="panel accent-panel">
              <p className="panel-label">Habit tracker</p>
              <h2>{monthNames[month]}</h2>
              <div className="month-switcher">
                <button onClick={() => applyMonthState(new Date(year, month - 1, 1))}>
                  Prev
                </button>
                <button onClick={() => applyMonthState(new Date())}>Today</button>
                <button onClick={() => applyMonthState(new Date(year, month + 1, 1))}>
                  Next
                </button>
              </div>
            </section>

            <section className="panel">
              <p className="panel-label">Quick health</p>
              <div className="score-card">
                <strong>{summary.focusScore}</strong>
                <span>Focus score</span>
              </div>
              <div className="setting-row">
                <span>Perfect days</span>
                <strong>{summary.perfectDays}</strong>
              </div>
              <div className="setting-row">
                <span>Avg per day</span>
                <strong>{summary.averagePerDay}</strong>
              </div>
              <div className="setting-row">
                <span>Projected done</span>
                <strong>{summary.projectedCompletion}</strong>
              </div>
            </section>

            <section className="panel">
              <div className="panel-header">
                <div>
                  <p className="panel-label">Create habits</p>
                  <h3>Advanced manager</h3>
                </div>
              </div>

              <div className="habit-add-grid">
                <input
                  value={habitName}
                  onChange={(event) => setHabitName(event.target.value)}
                  placeholder="Habit name"
                />
                <input
                  value={habitIcon}
                  onChange={(event) => setHabitIcon(event.target.value)}
                  placeholder="Short label"
                />
                <select
                  value={habitCategory}
                  onChange={(event) => setHabitCategory(event.target.value)}
                >
                  {Object.keys(categoryStyles).map((category) => (
                    <option key={category}>{category}</option>
                  ))}
                </select>
                <select
                  value={habitDifficulty}
                  onChange={(event) => setHabitDifficulty(event.target.value)}
                >
                  <option>Easy</option>
                  <option>Medium</option>
                  <option>Hard</option>
                </select>
                <button onClick={addHabit}>Add habit</button>
              </div>

              <div className="filter-row">
                <input
                  value={habitSearch}
                  onChange={(event) => setHabitSearch(event.target.value)}
                  placeholder="Search habits"
                />
                <select
                  value={categoryFilter}
                  onChange={(event) => setCategoryFilter(event.target.value)}
                >
                  {categoryOptions.map((option) => (
                    <option key={option}>{option}</option>
                  ))}
                </select>
                <select
                  value={sortMode}
                  onChange={(event) => setSortMode(event.target.value)}
                >
                  <option value="manual">Manual</option>
                  <option value="best">Best progress</option>
                  <option value="streak">Best streak</option>
                  <option value="category">By category</option>
                </select>
              </div>

              <div className="habit-editor-list">
                {filteredHabits.map((habit) => (
                  <div key={habit.id} className="habit-editor-card">
                    <div className="habit-editor-top">
                      <span
                        className="color-dot"
                        style={{ backgroundColor: habit.color }}
                      />
                      <input
                        value={habit.name}
                        onChange={(event) =>
                          updateHabit(habit.id, "name", event.target.value)
                        }
                      />
                    </div>
                    <div className="habit-editor-grid">
                      <input
                        value={habit.icon}
                        onChange={(event) =>
                          updateHabit(habit.id, "icon", event.target.value)
                        }
                      />
                      <select
                        value={habit.category}
                        onChange={(event) =>
                          updateHabit(habit.id, "category", event.target.value)
                        }
                      >
                        {Object.keys(categoryStyles).map((category) => (
                          <option key={category}>{category}</option>
                        ))}
                      </select>
                      <select
                        value={habit.difficulty}
                        onChange={(event) =>
                          updateHabit(habit.id, "difficulty", event.target.value)
                        }
                      >
                        <option>Easy</option>
                        <option>Medium</option>
                        <option>Hard</option>
                      </select>
                      <button
                        className="danger-button"
                        onClick={() => removeHabit(habit.id)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="panel">
              <p className="panel-label">Mood</p>
              <select value={mood} onChange={(event) => setMood(event.target.value)}>
                <option>Focused</option>
                <option>Calm</option>
                <option>Motivated</option>
                <option>Tired</option>
                <option>Overwhelmed</option>
              </select>
              <p className="panel-label compact-space">Motivation</p>
              <input
                value={motivation}
                onChange={(event) => setMotivation(event.target.value)}
                placeholder="Write a short motivator"
              />
            </section>
          </aside>

          <main className="main-column">
            <div className="chart-row">
              <section className="panel chart-panel">
                <div className="panel-header">
                  <div>
                    <p className="panel-label">Daily progress</p>
                    <h3>Completed habits each day</h3>
                  </div>
                </div>
                <Bar
                  data={{
                    labels: days.map((day) => String(day + 1)),
                    datasets: [
                      {
                        label: "Completed",
                        data: summary.dailyTotals,
                        backgroundColor: "#766247",
                        borderRadius: 6,
                      },
                    ],
                  }}
                  options={{
                    plugins: { legend: { display: false } },
                    scales: {
                      x: { grid: { display: false } },
                      y: { beginAtZero: true, ticks: { precision: 0 } },
                    },
                  }}
                />
              </section>

              <section className="panel chart-panel">
                <div className="panel-header">
                  <div>
                    <p className="panel-label">Weekly progress</p>
                    <h3>Totals by week</h3>
                  </div>
                </div>
                <Bar
                  data={{
                    labels: summary.weeklyTotals.map((_, index) => `Week ${index + 1}`),
                    datasets: [
                      {
                        label: "Week total",
                        data: summary.weeklyTotals,
                        backgroundColor: "#58745d",
                        borderRadius: 6,
                      },
                    ],
                  }}
                  options={{
                    plugins: { legend: { display: false } },
                    scales: {
                      x: { grid: { display: false } },
                      y: { beginAtZero: true, ticks: { precision: 0 } },
                    },
                  }}
                />
              </section>

              <section className="panel stats-panel">
                <div className="stat-card">
                  <span>Goal</span>
                  <strong>{summary.goal}</strong>
                </div>
                <div className="stat-card">
                  <span>Completed</span>
                  <strong>{summary.completed}</strong>
                </div>
                <div className="stat-card">
                  <span>Left</span>
                  <strong>{summary.left}</strong>
                </div>
                <div className="doughnut-wrap">
                  <Doughnut
                    data={{
                      labels: ["Done", "Left"],
                      datasets: [
                        {
                          data: [summary.completed, Math.max(summary.left, 1)],
                          backgroundColor: ["#d2a85a", "#dfd6c8"],
                          borderWidth: 0,
                        },
                      ],
                    }}
                    options={{
                      cutout: "68%",
                      plugins: { legend: { position: "bottom" } },
                    }}
                  />
                  <div className="completion-center">
                    <strong>{summary.completionRate}%</strong>
                    <span>Overall stats</span>
                  </div>
                </div>
              </section>
            </div>

            <section className="panel tracker-panel">
              <div className="tracker-head">
                <div>
                  <p className="panel-label">Monthly tracker</p>
                  <h3>Week-by-week check grid</h3>
                </div>
                <div className="tracker-hint">
                  {filteredHabitStats.length} visible habits · {categoryFilter} view
                </div>
              </div>

              <div className="tracker-grid-wrap">
                <div className="tracker-grid" style={{ "--days": daysInMonth }}>
                  <div className="tracker-row tracker-row-heading">
                    <div className="habit-name-cell">My habits</div>
                    {days.map((dayIndex) => (
                      <div
                        key={`head-${dayIndex}`}
                        className={`day-head ${
                          isCurrentMonth && dayIndex === todayIndex ? "today-head" : ""
                        }`}
                      >
                        {dayIndex + 1}
                      </div>
                    ))}
                  </div>

                  {filteredHabitStats.map((habit) => (
                    <div className="tracker-row" key={habit.id}>
                      <div className="habit-name-cell habit-meta-cell">
                        <span
                          className="color-dot"
                          style={{ backgroundColor: habit.color }}
                        />
                        <div>
                          <strong>{habit.name}</strong>
                          <small>
                            {habit.icon} · {habit.category} · {habit.currentStreak} streak
                          </small>
                        </div>
                      </div>
                      {days.map((dayIndex) => (
                        <button
                          key={`${habit.id}-${dayIndex}`}
                          className={`track-cell ${
                            data[habit.id]?.[dayIndex] ? "track-cell-active" : ""
                          }`}
                          onClick={() => toggleHabitDay(habit.id, dayIndex)}
                          style={{
                            borderColor: data[habit.id]?.[dayIndex]
                              ? habit.color
                              : undefined,
                            backgroundColor: data[habit.id]?.[dayIndex]
                              ? habit.color
                              : undefined,
                          }}
                        >
                          {data[habit.id]?.[dayIndex] ? "Yes" : ""}
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <div className="analysis-row">
              <section className="panel analysis-panel">
                <div className="panel-header">
                  <div>
                    <p className="panel-label">Analysis</p>
                    <h3>Habit performance</h3>
                  </div>
                </div>

                <div className="analysis-table">
                  <div className="analysis-table-head">
                    <span>Habit</span>
                    <span>Done</span>
                    <span>Rate</span>
                    <span>Streak</span>
                  </div>
                  {filteredHabitStats.map((item) => (
                    <div key={item.id} className="analysis-table-row">
                      <span>{item.name}</span>
                      <span>{item.completed}</span>
                      <span>{item.rate}%</span>
                      <span>{item.currentStreak}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="panel insights-panel">
                <p className="panel-label">Top habits</p>
                <h3>Best daily habits</h3>
                <ul className="plain-list">
                  {summary.topHabits.map((habit) => (
                    <li key={habit.id}>
                      <span>
                        {habit.name}
                        <small>{habit.category}</small>
                      </span>
                      <strong>{habit.rate}%</strong>
                    </li>
                  ))}
                </ul>

                <p className="panel-label compact-space">Auto insights</p>
                <ul className="insight-list">
                  {progressInsights.map((insight) => (
                    <li key={insight}>{insight}</li>
                  ))}
                </ul>
              </section>
            </div>

            <section className="panel category-panel">
              <div className="panel-header">
                <div>
                  <p className="panel-label">Category view</p>
                  <h3>Balance across life areas</h3>
                </div>
              </div>
              <div className="category-cards">
                {categoryBreakdown.map((item) => (
                  <div key={item.category} className="category-card">
                    <div className="category-card-head">
                      <span
                        className="color-dot"
                        style={{ backgroundColor: item.color }}
                      />
                      <strong>{item.category}</strong>
                    </div>
                    <span>{item.completed}/{item.goal} complete</span>
                    <div className="category-meter">
                      <div
                        className="category-meter-fill"
                        style={{
                          width: `${item.rate}%`,
                          backgroundColor: item.color,
                        }}
                      />
                    </div>
                    <strong>{item.rate}%</strong>
                  </div>
                ))}
              </div>
            </section>

            <section className="panel journal-panel">
              <div className="panel-header">
                <div>
                  <p className="panel-label">Reflection</p>
                  <h3>Journal note</h3>
                </div>
              </div>
              <textarea
                value={journal}
                onChange={(event) => setJournal(event.target.value)}
                placeholder="Write what worked, what felt hard, and what you want to improve."
              />
            </section>
          </main>
        </div>
      )}

      {tab === "analytics" && (
        <div className="analytics-layout">
          <section className="panel">
            <div className="panel-header">
              <div>
                <p className="panel-label">Monthly history</p>
                <h3>Completion trend</h3>
              </div>
            </div>
            <Line
              data={{
                labels: historyLabels,
                datasets: [
                  {
                    label: "Completion rate",
                    data: historyCompletion,
                    borderColor: "#6b6f9f",
                    backgroundColor: "rgba(107, 111, 159, 0.15)",
                    fill: true,
                    tension: 0.35,
                  },
                ],
              }}
              options={{
                plugins: { legend: { display: false } },
                scales: {
                  y: {
                    beginAtZero: true,
                    max: 100,
                  },
                },
              }}
            />
          </section>

          <section className="panel">
            <div className="panel-header">
              <div>
                <p className="panel-label">Focus history</p>
                <h3>Consistency score</h3>
              </div>
            </div>
            <Line
              data={{
                labels: historyLabels,
                datasets: [
                  {
                    label: "Focus score",
                    data: historyFocus,
                    borderColor: "#58745d",
                    backgroundColor: "rgba(88, 116, 93, 0.15)",
                    fill: true,
                    tension: 0.35,
                  },
                ],
              }}
              options={{
                plugins: { legend: { display: false } },
                scales: {
                  y: {
                    beginAtZero: true,
                    max: 100,
                  },
                },
              }}
            />
          </section>

          <section className="panel">
            <div className="panel-header">
              <div>
                <p className="panel-label">Output history</p>
                <h3>Total habits completed</h3>
              </div>
            </div>
            <Bar
              data={{
                labels: historyLabels,
                datasets: [
                  {
                    label: "Completed",
                    data: historyCompleted,
                    backgroundColor: "#d2a85a",
                    borderRadius: 8,
                  },
                ],
              }}
              options={{
                plugins: { legend: { display: false } },
                scales: {
                  y: {
                    beginAtZero: true,
                    ticks: { precision: 0 },
                  },
                },
              }}
            />
          </section>

          <section className="panel analytics-wide">
            <div className="panel-header">
              <div>
                <p className="panel-label">Category performance</p>
                <h3>Which area is strongest</h3>
              </div>
            </div>
            <Bar
              data={{
                labels: categoryBreakdown.map((item) => item.category),
                datasets: [
                  {
                    label: "Category rate",
                    data: categoryBreakdown.map((item) => item.rate),
                    backgroundColor: categoryBreakdown.map((item) => item.color),
                    borderRadius: 8,
                  },
                ],
              }}
              options={{
                plugins: { legend: { display: false } },
                scales: {
                  y: {
                    beginAtZero: true,
                    max: 100,
                  },
                },
              }}
            />
          </section>

          <section className="panel reminder-panel">
            <div className="panel-header">
              <div>
                <p className="panel-label">Reminder settings</p>
                <h3>Browser notification</h3>
              </div>
            </div>
            <label className="toggle-row">
              <span>Enable daily reminder</span>
              <input
                type="checkbox"
                checked={reminderEnabled}
                onChange={(event) => setReminderEnabled(event.target.checked)}
              />
            </label>
            <div className="reminder-fields">
              <input
                type="time"
                value={reminderTime}
                onChange={(event) => setReminderTime(event.target.value)}
              />
              <input
                value={reminderMessage}
                onChange={(event) => setReminderMessage(event.target.value)}
                placeholder="Reminder text"
              />
            </div>
            <p className="support-text">
              Keep the tracker open in your browser if you want the reminder to fire.
            </p>
          </section>
        </div>
      )}

      {tab === "projects" && (
        <div className="projects-layout">
          <section className="panel">
            <div className="panel-header">
              <div>
                <p className="panel-label">Projects</p>
                <h3>Roadmap tracker</h3>
              </div>
            </div>
            <div className="project-list">
              {projects.map((project, index) => (
                <div key={`project-${index}`} className="project-card">
                  <input
                    value={project.name}
                    onChange={(event) =>
                      updateProject(index, "name", event.target.value)
                    }
                    placeholder={`Project ${index + 1}`}
                  />
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={project.progress}
                    onChange={(event) =>
                      updateProject(index, "progress", Number(event.target.value))
                    }
                  />
                  <span>{project.progress}%</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      <button
        className={`floating-codex-button ${assistantOpen ? "floating-open" : ""}`}
        onClick={() => setAssistantOpen((previous) => !previous)}
      >
        <span className="floating-codex-rings" aria-hidden="true">
          <span className="floating-codex-core">
            <span />
            <span />
            <span />
            <span />
          </span>
        </span>
      </button>

      {assistantOpen && (
        <div className="floating-codex-panel">
          <section className="panel codex-chat-panel">
            <div className="panel-header">
              <div>
                <p className="panel-label">Codex assistant</p>
                <h3>Real-time conversation</h3>
              </div>
              <div className="tracker-hint">
                {assistantBusy ? "Thinking..." : "Live app memory"}
              </div>
            </div>

            <div className="codex-context-grid">
              <div className="stat-card">
                <span>Completion</span>
                <strong>{summary.completionRate}%</strong>
              </div>
              <div className="stat-card">
                <span>Focus score</span>
                <strong>{summary.focusScore}</strong>
              </div>
              <div className="stat-card">
                <span>Streak</span>
                <strong>{streak}</strong>
              </div>
            </div>

            <div className="assistant-settings">
              <input
                type="password"
                value={assistantApiKey}
                onChange={(event) => setAssistantApiKey(event.target.value)}
                placeholder="OpenAI API key"
              />
              <input
                value={assistantModel}
                onChange={(event) => setAssistantModel(event.target.value)}
                placeholder="Model"
              />
              <button
                className="ghost-button"
                onClick={() => {
                  setAssistantMessages([
                    createAssistantMessage(
                      "assistant",
                      "Conversation memory cleared. I’m ready for a fresh chat."
                    ),
                  ]);
                  logActivity("Cleared Codex conversation memory.", "assistant");
                }}
              >
                Reset chat
              </button>
            </div>

            {assistantError ? <p className="assistant-error">{assistantError}</p> : null}

            <div className="chat-thread">
              {assistantMessages.map((message) => (
                <div
                  key={message.id}
                  className={`chat-bubble ${
                    message.role === "assistant" ? "assistant-bubble" : "user-bubble"
                  }`}
                >
                  <strong>{message.role === "assistant" ? "Codex" : "You"}</strong>
                  <p>{message.text}</p>
                </div>
              ))}
            </div>

            <div className="chat-compose">
              <textarea
                value={assistantInput}
                onChange={(event) => setAssistantInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void handleAssistantSubmit();
                  }
                }}
                placeholder="Ask Codex about your progress, weak habits, streaks, or what to do next."
              />
              <button
                className="ghost-button"
                onClick={() => {
                  void handleAssistantSubmit();
                }}
                disabled={assistantBusy}
              >
                {assistantBusy ? "Sending..." : "Send"}
              </button>
            </div>
          </section>

          <section className="panel codex-side-panel">
            <div className="panel-header">
              <div>
                <p className="panel-label">Activity memory</p>
                <h3>What Codex is tracking</h3>
              </div>
            </div>
            <ul className="activity-list">
              {activityLog.length ? (
                activityLog.map((entry) => (
                  <li key={entry.id}>
                    <strong>{entry.type}</strong>
                    <span>{entry.text}</span>
                  </li>
                ))
              ) : (
                <li>
                  <strong>ready</strong>
                  <span>Start using the app and Codex will log your actions here.</span>
                </li>
              )}
            </ul>
          </section>
        </div>
      )}

      {showLogin && (
        <div className="modal-overlay">
          <div className="modal-box">
            <h2>Sign in</h2>
            <p>Login once to sync habits, analytics, and reminder settings online.</p>
            <button
              onClick={() =>
                signInWithPopup(auth, provider).then(() => setShowLogin(false))
              }
            >
              Continue with Google
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
