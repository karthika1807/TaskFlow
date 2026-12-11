
import { useState, useEffect } from "react";
import "./App.css";

const API_URL = "http://localhost:5000/api/tasks";
const AUTH_URL = "http://localhost:5000/api/auth";

// Format date as DD/MM/YYYY
function formatDate(dateString) {
  if (!dateString) return "No due date";

  const dateKey =
    typeof dateString === "string"
      ? dateString.substring(0, 10)
      : "";

  // Handle YYYY-MM-DD dates without timezone shifting
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    const [year, month, day] = dateKey.split("-");
    return `${day}/${month}/${year}`;
  }

  const date = new Date(dateString);

  if (isNaN(date.getTime())) return dateString;

  return date.toLocaleDateString("en-GB");
}

function App() {
  // Authentication state
  const [token, setToken] = useState(
    localStorage.getItem("taskflow_token")
  );

  const [user, setUser] = useState(
    JSON.parse(localStorage.getItem("taskflow_user") || "null")
  );

  // Dark / Light Theme
  const [theme, setTheme] = useState(
    localStorage.getItem("taskflow_theme") || "dark"
  );

  // Apply and save theme whenever it changes
  useEffect(() => {
    localStorage.setItem("taskflow_theme", theme);
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  // Task state
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(false);

  // Login / Register
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");

  // Navigation
  const [activePage, setActivePage] = useState("Dashboard");

  // Search, filters and sorting
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [priorityFilter, setPriorityFilter] = useState("All");
  const [sortBy, setSortBy] = useState("recent");

  // Add Task modal
  const [showModal, setShowModal] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newPriority, setNewPriority] = useState("Medium");
  const [newDueDate, setNewDueDate] = useState("");

  // Edit Task modal
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editPriority, setEditPriority] = useState("Medium");
  const [editDueDate, setEditDueDate] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Calendar state
  const [calendarDate, setCalendarDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState("");

  // Format date as YYYY-MM-DD
  const getDateKey = (date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  };

  // Safely get a task's due date
  const getTaskDateKey = (dueDate) => {
    if (!dueDate) return "";

    if (typeof dueDate === "string" && dueDate.length >= 10) {
      return dueDate.substring(0, 10);
    }

    return getDateKey(new Date(dueDate));
  };

  // Get task creation timestamp for sorting
  const getCreatedTime = (task) => {
    if (task.createdAt) {
      return new Date(task.createdAt).getTime();
    }

    // MongoDB ObjectId contains creation timestamp
    if (task._id && task._id.length === 24) {
      return parseInt(task._id.substring(0, 8), 16) * 1000;
    }

    return 0;
  };

  // API headers
  const getAuthHeaders = () => ({
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  });

  
  // Login or Register
  const handleAuth = async (e) => {
    e.preventDefault();

    const endpoint = isRegister ? "register" : "login";

    try {
      const response = await fetch(`${AUTH_URL}/${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name,
          email,
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.message || "Authentication failed");
        return;
      }

      // After successful registration, go back to Login
      if (isRegister) {
        alert("Registration successful! Please login.");
        setIsRegister(false);
        setName("");
        setEmail("");
        setPassword("");
        return;
      }

      // Save login details only after successful Login
      localStorage.setItem("taskflow_token", data.token);
      localStorage.setItem("taskflow_user", JSON.stringify(data.user));

      setToken(data.token);
      setUser(data.user);

    } catch (error) {
      alert("Unable to connect to the backend.");
    }
  };


  // Logout
  const logout = () => {
    localStorage.removeItem("taskflow_token");
    localStorage.removeItem("taskflow_user");

    setToken(null);
    setUser(null);
    setTasks([]);
  };

  // Fetch tasks
  const fetchTasks = async () => {
    if (!token) return;

    setLoading(true);

    try {
      const response = await fetch(API_URL, {
        headers: getAuthHeaders(),
      });

      if (response.status === 401) {
        logout();
        return;
      }

      const data = await response.json();

      if (response.ok) {
        setTasks(Array.isArray(data) ? data : data.tasks || []);
      } else {
        alert(data.message || "Unable to load tasks");
      }
    } catch (error) {
      console.error(error);
      alert("Unable to load tasks. Please check the backend.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchTasks();
    }
  }, [token]);

  // Add task
  const addTask = async (e) => {
    e.preventDefault();

    if (!newTitle.trim()) {
      alert("Please enter a task title");
      return;
    }

    const taskData = {
      title: newTitle.trim(),
      description: newDescription,
      priority: newPriority,
      dueDate: newDueDate || null,
      status: "To Do",
    };

    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: getAuthHeaders(),
        body: JSON.stringify(taskData),
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.message || "Failed to add task");
        return;
      }

      setTasks((prev) => [...prev, data.task || data]);

      setNewTitle("");
      setNewDescription("");
      setNewPriority("Medium");
      setNewDueDate("");
      setShowModal(false);
    } catch (error) {
      alert("Unable to add task");
    }
  };

  // Open Edit Task modal and fill it with existing task details
  const openEditTask = (task) => {
    setEditingTaskId(task._id);
    setEditTitle(task.title || "");
    setEditDescription(task.description || "");
    setEditPriority(task.priority || "Medium");
    setEditDueDate(getTaskDateKey(task.dueDate));
    setEditCategory(task.category || "");
    setShowEditModal(true);
  };

  // Save edited task to MongoDB
  const saveEditTask = async (e) => {
    e.preventDefault();

    if (!editTitle.trim()) {
      alert("Please enter a task title");
      return;
    }

    setSavingEdit(true);

    const updatedData = {
      title: editTitle.trim(),
      description: editDescription,
      priority: editPriority,
      dueDate: editDueDate || null,
      category: editCategory.trim(),
    };

    try {
      const response = await fetch(`${API_URL}/${editingTaskId}`, {
        method: "PUT",
        headers: getAuthHeaders(),
        body: JSON.stringify(updatedData),
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.message || "Unable to save task changes");
        return;
      }

      const updatedTask = data.task || data;

      // Update task in React state without refreshing the page
      setTasks((prev) =>
        prev.map((task) =>
          task._id === editingTaskId
            ? { ...task, ...updatedTask }
            : task
        )
      );

      setShowEditModal(false);
      setEditingTaskId(null);

      alert("Task updated successfully!");
    } catch (error) {
      console.error(error);
      alert("Unable to update task. Please check the backend.");
    } finally {
      setSavingEdit(false);
    }
  };

  // Update task status
  const toggleTask = async (task) => {
    let newStatus;

    if (task.status === "To Do") {
      newStatus = "In Progress";
    } else if (task.status === "In Progress") {
      newStatus = "Completed";
    } else {
      newStatus = "To Do";
    }

    try {
      const response = await fetch(`${API_URL}/${task._id}`, {
        method: "PUT",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          status: newStatus,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.message || "Failed to update task");
        return;
      }

      const updatedTask = data.task || data;

      setTasks((prev) =>
        prev.map((t) =>
          t._id === task._id
            ? { ...t, ...updatedTask, status: newStatus }
            : t
        )
      );
    } catch (error) {
      alert("Unable to update task");
    }
  };

  // Delete task
  const deleteTask = async (id) => {
    if (!window.confirm("Are you sure you want to delete this task?")) {
      return;
    }

    try {
      const response = await fetch(`${API_URL}/${id}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.message || "Failed to delete task");
        return;
      }

      setTasks((prev) => prev.filter((task) => task._id !== id));
    } catch (error) {
      alert("Unable to delete task");
    }
  };

  // Dashboard statistics
  const totalTasks = tasks.length;

  const inProgressTasks = tasks.filter(
    (task) => task.status === "In Progress"
  ).length;

  const completedTasks = tasks.filter(
    (task) => task.status === "Completed"
  ).length;

  // Today's date in YYYY-MM-DD format
  const todayKey = getDateKey(new Date());

  // Tasks due today that are not completed
  const tasksDueToday = tasks.filter(
    (task) =>
      task.dueDate &&
      getTaskDateKey(task.dueDate) === todayKey &&
      task.status !== "Completed"
  );

  // Overdue tasks that are not completed
  const overdueTaskList = tasks.filter(
    (task) =>
      task.dueDate &&
      getTaskDateKey(task.dueDate) < todayKey &&
      task.status !== "Completed"
  );

  // Overdue count
  const overdueTasks = overdueTaskList.length;

  // Search and filter
  const filteredTasks = tasks.filter((task) => {
    const matchesSearch =
      task.title?.toLowerCase().includes(search.toLowerCase()) ||
      task.description?.toLowerCase().includes(search.toLowerCase());

    const matchesStatus =
      statusFilter === "All" || task.status === statusFilter;

    const matchesPriority =
      priorityFilter === "All" || task.priority === priorityFilter;

    return matchesSearch && matchesStatus && matchesPriority;
  });

  // Sort filtered tasks
  const sortedTasks = [...filteredTasks].sort((a, b) => {
    // Recently Created: newest first
    if (sortBy === "recent") {
      return getCreatedTime(b) - getCreatedTime(a);
    }

    // Due Date: earliest first, tasks without dates go last
    if (sortBy === "dueDate") {
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;

      return (
        new Date(a.dueDate).getTime() -
        new Date(b.dueDate).getTime()
      );
    }

    // Priority: High -> Medium -> Low
    if (sortBy === "priority") {
      const priorityRank = {
        High: 1,
        Medium: 2,
        Low: 3,
      };

      return (
        (priorityRank[a.priority] || 4) -
        (priorityRank[b.priority] || 4)
      );
    }

    // Alphabetical: A -> Z
    if (sortBy === "alphabetical") {
      return (a.title || "").localeCompare(b.title || "");
    }

    return 0;
  });

  // Render task card
  const renderTaskCard = (task) => (
    <div className="task-card" key={task._id}>
      <div className="task-info">
        <h3
          className={
            task.status === "Completed" ? "completed-task" : ""
          }
        >
          {task.title}
        </h3>

        <p>{task.description || "No description"}</p>

        <div className="task-details">
          <span className={`priority ${task.priority?.toLowerCase()}`}>
            {task.priority || "Medium"} Priority
          </span>

          <span className="task-status">
            {task.status || "To Do"}
          </span>

          {task.category && (
            <span className="task-category">
              Category: {task.category}
            </span>
          )}

          {task.dueDate && (
            <span>
              Due: {formatDate(task.dueDate)}
            </span>
          )}
        </div>
      </div>

      <div className="task-actions">
        <button
          className="edit-btn"
          onClick={() => openEditTask(task)}
        >
          ✏️ Edit
        </button>

        {task.status === "To Do" && (
          <button
            className="complete-btn"
            onClick={() => toggleTask(task)}
          >
            ▶ Start Task
          </button>
        )}

        {task.status === "In Progress" && (
          <button
            className="complete-btn"
            onClick={() => toggleTask(task)}
          >
            ✓ Complete
          </button>
        )}

        {task.status === "Completed" && (
          <button
            className="complete-btn"
            onClick={() => toggleTask(task)}
          >
            ↩ Undo
          </button>
        )}

        <button
          className="delete-btn"
          onClick={() => deleteTask(task._id)}
        >
          🗑 Delete
        </button>
      </div>
    </div>
  );

  // Calendar tasks
  const calendarTasks = tasks
    .filter((task) => task.dueDate)
    .sort(
      (a, b) => new Date(a.dueDate) - new Date(b.dueDate)
    );

  // Login screen
  if (!token) {
    return (
      <div className="auth-container">
        <form className="auth-form" onSubmit={handleAuth}>
          <h1>TaskFlow</h1>
          <p>Your personal task management system</p>

          {isRegister && (
            <input
              type="text"
              placeholder="Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          )}

          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <button type="submit">
            {isRegister ? "Register" : "Login"}
          </button>

          <p>
            {isRegister
              ? "Already have an account?"
              : "Don't have an account?"}

            <span
              onClick={() => setIsRegister(!isRegister)}
              style={{
                cursor: "pointer",
                color: "#00d4ff",
                marginLeft: "8px",
              }}
            >
              {isRegister ? "Login" : "Register"}
            </span>
          </p>
        </form>
      </div>
    );
  }

  return (
    <div className="app">
      {/* Sidebar */}
      <aside className="sidebar">
        <h2>TaskFlow</h2>

        <nav>
          <p
            className={activePage === "Dashboard" ? "active" : ""}
            onClick={() => setActivePage("Dashboard")}
          >
            ▦ Dashboard
          </p>

          <p
            className={activePage === "My Tasks" ? "active" : ""}
            onClick={() => setActivePage("My Tasks")}
          >
            ✓ My Tasks
          </p>

          <p
            className={activePage === "Calendar" ? "active" : ""}
            onClick={() => setActivePage("Calendar")}
          >
            ▣ Calendar
          </p>

          <p
            className={activePage === "Settings" ? "active" : ""}
            onClick={() => setActivePage("Settings")}
          >
            ⚙ Settings
          </p>
        </nav>

        <button className="logout-btn" onClick={logout}>
          Logout
        </button>
      </aside>

      {/* Main content */}
      <main className="main">
        <header className="header">
          <div>
            <h1>{activePage}</h1>
            <p>Welcome back, {user?.name || user?.email || "User"}!</p>
          </div>

          {(activePage === "Dashboard" ||
            activePage === "My Tasks") && (
            <button
              className="add-btn"
              onClick={() => setShowModal(true)}
            >
              + Add Task
            </button>
          )}
        </header>

        {/* Dashboard */}
        {activePage === "Dashboard" && (
          <>
            {/* Statistics Cards */}
            <div className="stats">
              <div className="stat-card">
                <h3>Total Tasks</h3>
                <h2>{totalTasks}</h2>
              </div>

              <div className="stat-card">
                <h3>In Progress</h3>
                <h2>{inProgressTasks}</h2>
              </div>

              <div className="stat-card">
                <h3>Completed</h3>
                <h2>{completedTasks}</h2>
              </div>

              <div className="stat-card">
                <h3>Overdue</h3>
                <h2>{overdueTasks}</h2>
              </div>
            </div>

            {/* Deadline Alerts */}
            <section
              className="task-section"
              style={{ marginTop: "25px" }}
            >
              <h2>⏰ Deadline Alerts</h2>

              {/* Tasks Due Today */}
              <div
                style={{
                  padding: "18px",
                  marginBottom: "20px",
                  borderRadius: "12px",
                  border: "1px solid #e5a000",
                  background:
                    theme === "light" ? "#fff8e5" : "#382e1b",
                }}
              >
                <h3 style={{ color: "#e5a000", marginTop: 0 }}>
                  📅 Tasks Due Today ({tasksDueToday.length})
                </h3>

                {tasksDueToday.length === 0 ? (
                  <p>
                    No unfinished tasks due today. You're all clear!
                  </p>
                ) : (
                  tasksDueToday.map((task) => (
                    <div
                      key={task._id}
                      style={{
                        padding: "12px",
                        marginBottom: "10px",
                        borderRadius: "8px",
                        border: "1px solid #d6a33d",
                        background:
                          theme === "light" ? "#ffffff" : "#292638",
                      }}
                    >
                      <strong>{task.title}</strong>

                      <p style={{ margin: "6px 0" }}>
                        Status: {task.status || "To Do"}
                      </p>

                      <p style={{ margin: "6px 0" }}>
                        Priority: {task.priority || "Medium"}
                      </p>

                      <button
                        className="complete-btn"
                        onClick={() => toggleTask(task)}
                      >
                        {task.status === "In Progress"
                          ? "✓ Complete Task"
                          : "▶ Start Task"}
                      </button>
                    </div>
                  ))
                )}
              </div>

              {/* Overdue Tasks */}
              <div
                style={{
                  padding: "18px",
                  borderRadius: "12px",
                  border: "1px solid #e05252",
                  background:
                    theme === "light" ? "#fff0f0" : "#382222",
                }}
              >
                <h3 style={{ color: "#e05252", marginTop: 0 }}>
                  ⚠️ Overdue Tasks ({overdueTaskList.length})
                </h3>

                {overdueTaskList.length === 0 ? (
                  <p>No overdue tasks. You're on track!</p>
                ) : (
                  overdueTaskList.map((task) => (
                    <div
                      key={task._id}
                      style={{
                        padding: "12px",
                        marginBottom: "10px",
                        borderRadius: "8px",
                        border: "1px solid #d46a6a",
                        background:
                          theme === "light" ? "#ffffff" : "#292638",
                      }}
                    >
                      <strong>{task.title}</strong>

                      <p style={{ margin: "6px 0" }}>
                        Due: {formatDate(task.dueDate)}
                      </p>

                      <p style={{ margin: "6px 0" }}>
                        Status: {task.status || "To Do"}
                      </p>

                      <p style={{ margin: "6px 0" }}>
                        Priority: {task.priority || "Medium"}
                      </p>

                      <button
                        className="complete-btn"
                        onClick={() => toggleTask(task)}
                      >
                        {task.status === "In Progress"
                          ? "✓ Complete Task"
                          : "▶ Start Task"}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Recent Tasks */}
            <section className="task-section">
              <h2>Recent Tasks</h2>

              {loading ? (
                <p>Loading tasks...</p>
              ) : tasks.length === 0 ? (
                <p>No tasks yet. Click Add Task to get started!</p>
              ) : (
                [...tasks]
                  .sort(
                    (a, b) => getCreatedTime(b) - getCreatedTime(a)
                  )
                  .slice(0, 5)
                  .map(renderTaskCard)
              )}
            </section>
          </>
        )}

        {/* My Tasks */}
        {activePage === "My Tasks" && (
          <section className="task-section">
            <div className="task-filters">
              <input
                type="text"
                placeholder="Search tasks..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="All">All Status</option>
                <option value="To Do">To Do</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>

              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
              >
                <option value="All">All Priorities</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>

              {/* Sorting dropdown */}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="recent">Recently Created</option>
                <option value="dueDate">Due Date (Earliest First)</option>
                <option value="priority">Priority (High to Low)</option>
                <option value="alphabetical">Alphabetical (A-Z)</option>
              </select>
            </div>

            {loading ? (
              <p>Loading tasks...</p>
            ) : sortedTasks.length === 0 ? (
              <p>No matching tasks found.</p>
            ) : (
              sortedTasks.map(renderTaskCard)
            )}
          </section>
        )}

        {/* Monthly Calendar */}
        {activePage === "Calendar" && (
          <section className="task-section calendar-page">
            <div className="calendar-card">
              <div className="calendar-header">
                <button
                  className="calendar-nav-btn"
                  onClick={() =>
                    setCalendarDate(
                      new Date(
                        calendarDate.getFullYear(),
                        calendarDate.getMonth() - 1,
                        1
                      )
                    )
                  }
                >
                  ←
                </button>

                <h2>
                  {calendarDate.toLocaleString("default", {
                    month: "long",
                    year: "numeric",
                  })}
                </h2>

                <button
                  className="calendar-nav-btn"
                  onClick={() =>
                    setCalendarDate(
                      new Date(
                        calendarDate.getFullYear(),
                        calendarDate.getMonth() + 1,
                        1
                      )
                    )
                  }
                >
                  →
                </button>
              </div>

              <button
                className="calendar-today-btn"
                onClick={() => {
                  setCalendarDate(new Date());
                  setSelectedDate(getDateKey(new Date()));
                }}
              >
                Go to Today
              </button>

              <div className="calendar-weekdays">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
                  (day) => (
                    <div key={day}>{day}</div>
                  )
                )}
              </div>

              <div className="calendar-grid">
                {/* Empty cells before the first day */}
                {Array.from({
                  length: new Date(
                    calendarDate.getFullYear(),
                    calendarDate.getMonth(),
                    1
                  ).getDay(),
                }).map((_, index) => (
                  <div
                    key={`empty-${index}`}
                    className="calendar-empty"
                  />
                ))}

                {/* Calendar dates */}
                {Array.from({
                  length: new Date(
                    calendarDate.getFullYear(),
                    calendarDate.getMonth() + 1,
                    0
                  ).getDate(),
                }).map((_, index) => {
                  const day = index + 1;

                  const date = new Date(
                    calendarDate.getFullYear(),
                    calendarDate.getMonth(),
                    day
                  );

                  const dateKey = getDateKey(date);

                  const dayTasks = calendarTasks.filter(
                    (task) => getTaskDateKey(task.dueDate) === dateKey
                  );

                  const todayKey = getDateKey(new Date());
                  const isToday = dateKey === todayKey;
                  const isSelected = selectedDate === dateKey;

                  return (
                    <button
                      key={day}
                      className={`calendar-day ${
                        isToday ? "today" : ""
                      } ${dayTasks.length > 0 ? "has-tasks" : ""} ${
                        isSelected ? "selected-day" : ""
                      }`}
                      onClick={() => setSelectedDate(dateKey)}
                    >
                      <span className="calendar-day-number">
                        {day}
                      </span>

                      {dayTasks.length > 0 && (
                        <>
                          <span className="calendar-task-dot"></span>
                          <span className="calendar-task-count">
                            {dayTasks.length} task
                            {dayTasks.length !== 1 ? "s" : ""}
                          </span>
                        </>
                      )}

                      {dayTasks.slice(0, 2).map((task) => (
                        <span
                          key={task._id}
                          className={`calendar-task ${
                            task.status === "Completed"
                              ? "calendar-task-completed"
                              : ""
                          }`}
                          title={task.title}
                        >
                          {task.title}
                        </span>
                      ))}

                      {dayTasks.length > 2 && (
                        <span className="calendar-more">
                          +{dayTasks.length - 2} more
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected date task details */}
            {selectedDate && (
              <div className="selected-date-section">
                <h2>
                  📅 Tasks for{" "}
                  {new Date(
                    selectedDate + "T00:00:00"
                  ).toLocaleDateString("default", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </h2>

                {calendarTasks.filter(
                  (task) => getTaskDateKey(task.dueDate) === selectedDate
                ).length === 0 ? (
                  <p>No tasks scheduled for this date.</p>
                ) : (
                  calendarTasks
                    .filter(
                      (task) =>
                        getTaskDateKey(task.dueDate) === selectedDate
                    )
                    .map(renderTaskCard)
                )}
              </div>
            )}

            {tasks.some((task) => !task.dueDate) && (
              <p className="calendar-note">
                ℹ️ Some tasks don't have due dates and aren't shown here.
              </p>
            )}
          </section>
        )}

        {/* Settings */}
        {activePage === "Settings" && (
          <section className="settings-panel">
            <h2>Account Settings</h2>

            <div className="settings-row">
              <strong>Name</strong>
              <span>{user?.name || "Not provided"}</span>
            </div>

            <div className="settings-row">
              <strong>Email</strong>
              <span>{user?.email || "Not provided"}</span>
            </div>

            <div className="settings-row">
              <strong>Total Tasks</strong>
              <span>{totalTasks}</span>
            </div>

            <div className="settings-row">
              <strong>Completed Tasks</strong>
              <span>{completedTasks}</span>
            </div>

            {/* Appearance Settings */}
            <div className="settings-row">
              <div>
                <strong>Appearance</strong>
                <p>
                  {theme === "dark"
                    ? "Dark Mode 🌙"
                    : "Light Mode ☀️"}
                </p>
              </div>

              <button
                className="theme-toggle-btn"
                onClick={() =>
                  setTheme(theme === "dark" ? "light" : "dark")
                }
              >
                {theme === "dark"
                  ? "☀️ Switch to Light Mode"
                  : "🌙 Switch to Dark Mode"}
              </button>
            </div>

            <button className="logout-btn" onClick={logout}>
              Logout from TaskFlow
            </button>
          </section>
        )}
      </main>

      {/* Add Task Modal */}
      {showModal && (
        <div className="modal-overlay">
          <div className="modal">
            <h2>Add New Task</h2>

            <form onSubmit={addTask}>
              <input
                type="text"
                placeholder="Task title"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                required
              />

              <textarea
                placeholder="Task description"
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
              />

              <label>Priority</label>

              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value)}
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>

              <label>Due Date</label>

              <input
                type="date"
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
              />

              <div className="modal-actions">
                <button type="submit" className="add-btn">
                  Save Task
                </button>

                <button
                  type="button"
                  className="delete-btn"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Task Modal */}
      {showEditModal && (
        <div className="modal-overlay">
          <div className="modal edit-task-modal">
            <h2>✏️ Edit Task</h2>

            <form onSubmit={saveEditTask}>
              <label>Task Title</label>

              <input
                type="text"
                placeholder="Task title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                required
              />

              <label>Description</label>

              <textarea
                placeholder="Task description"
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
              />

              <label>Priority</label>

              <select
                value={editPriority}
                onChange={(e) => setEditPriority(e.target.value)}
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>

              <label>Due Date</label>

              <input
                type="date"
                value={editDueDate}
                onChange={(e) => setEditDueDate(e.target.value)}
              />

              <label>Category</label>

              <input
                type="text"
                placeholder="Category (optional)"
                value={editCategory}
                onChange={(e) => setEditCategory(e.target.value)}
              />

              <div className="modal-actions">
                <button
                  type="submit"
                  className="add-btn"
                  disabled={savingEdit}
                >
                  {savingEdit ? "Saving..." : "Save Changes"}
                </button>

                <button
                  type="button"
                  className="delete-btn"
                  disabled={savingEdit}
                  onClick={() => setShowEditModal(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
