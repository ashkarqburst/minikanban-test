import React, { useState, useEffect, useCallback } from "react";

import { getAccessToken } from "./utils/tokenStorage";

const API_URL = process.env.REACT_APP_API_URL || "http://localhost:8000";

function App() {
  const [tasks, setTasks] = useState([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");

  const fetchTasks = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/tasks`);
      if (!res.ok) {
        console.error("Failed to fetch tasks:", res.status);
        return;
      }
      const data = await res.json();
      if (Array.isArray(data)) {
        setTasks(data);
      }
    } catch (err) {
      console.error("Failed to fetch tasks:", err);
    }
  }, []);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const addTask = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    try {
      const res = await fetch(`${API_URL}/api/tasks`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(getAccessToken()
            ? { Authorization: `Bearer ${getAccessToken()}` }
            : {}),
        },
        body: JSON.stringify({ title, description, status: "todo" }),
      });
      if (!res.ok) {
        console.error("Failed to create task:", res.status);
        return;
      }
      setTitle("");
      setDescription("");
      fetchTasks();
    } catch (err) {
      console.error("Failed to create task:", err);
    }
  };

  const moveTask = async (taskId, newStatus) => {
    try {
      await fetch(`${API_URL}/api/tasks/${taskId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      fetchTasks();
    } catch (err) {
      console.error("Failed to update task:", err);
    }
  };

  const deleteTask = async (taskId) => {
    try {
      await fetch(`${API_URL}/api/tasks/${taskId}`, { method: "DELETE" });
      fetchTasks();
    } catch (err) {
      console.error("Failed to delete task:", err);
    }
  };

  const columns = [
    { key: "todo", label: "To Do" },
    { key: "in_progress", label: "In Progress" },
    { key: "done", label: "Done" },
  ];

  return (
    <div>
      <h1>Mini Kanban Board</h1>
      <div className="board">
        {columns.map((col) => (
          <div className="column" key={col.key}>
            <h2>{col.label}</h2>

            {col.key === "todo" && (
              <form className="add-task-form" onSubmit={addTask}>
                <input
                  type="text"
                  placeholder="Task title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  aria-label="Task title"
                  required
                />
                <textarea
                  placeholder="Description (optional)"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  aria-label="Task description"
                  rows={2}
                />
                <button type="submit">Add Task</button>
              </form>
            )}

            {tasks
              .filter((t) => t.status === col.key)
              .map((task) => (
                <div className="card" key={task.id}>
                  <h3>{task.title}</h3>
                  {task.description && <p>{task.description}</p>}
                  <div className="card-actions">
                    {col.key !== "todo" && (
                      <button
                        onClick={() =>
                          moveTask(
                            task.id,
                            col.key === "in_progress" ? "todo" : "in_progress"
                          )
                        }
                      >
                        ← Move Back
                      </button>
                    )}
                    {col.key !== "done" && (
                      <button
                        onClick={() =>
                          moveTask(
                            task.id,
                            col.key === "todo" ? "in_progress" : "done"
                          )
                        }
                      >
                        Move Forward →
                      </button>
                    )}
                    <button
                      className="delete"
                      onClick={() => deleteTask(task.id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
