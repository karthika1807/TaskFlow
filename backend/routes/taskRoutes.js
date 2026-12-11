
const express = require("express");
const mongoose = require("mongoose");
const Task = require("../models/Task");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// Protect every route below with JWT authentication
router.use(authMiddleware);

// GET: Fetch only the logged-in user's tasks
router.get("/", async (req, res) => {
  try {
    const tasks = await Task.find({
      user: req.userId,
    }).sort({
      createdAt: -1,
    });

    res.json(tasks);
  } catch (error) {
    res.status(500).json({
      message: "Unable to fetch tasks",
    });
  }
});

// POST: Create a task for the logged-in user
router.post("/", async (req, res) => {
  try {
    const {
      title,
      description,
      priority,
      status,
      dueDate,
      category,
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({
        message: "Task title is required",
      });
    }

    const task = await Task.create({
      user: req.userId,
      title: title.trim(),
      description,
      priority,
      status,
      dueDate,
      category,
    });

    res.status(201).json(task);
  } catch (error) {
    res.status(400).json({
      message: "Unable to create task",
    });
  }
});

// PUT: Edit or update only a task owned by the logged-in user
router.put("/:id", async (req, res) => {
  try {
    // Check whether the task ID is valid
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "Invalid task ID",
      });
    }

    // Only these fields can be updated
    const allowedFields = [
      "title",
      "description",
      "priority",
      "status",
      "dueDate",
      "category",
    ];

    const updates = {};

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    // Validate task title if it is being updated
    if (
      updates.title !== undefined &&
      (!updates.title || !updates.title.trim())
    ) {
      return res.status(400).json({
        message: "Task title is required",
      });
    }

    // Remove unnecessary spaces from title
    if (updates.title !== undefined) {
      updates.title = updates.title.trim();
    }

    // Update only the logged-in user's task
    const updatedTask = await Task.findOneAndUpdate(
      {
        _id: req.params.id,
        user: req.userId,
      },
      {
        $set: updates,
      },
      {
        returnDocument: "after",
        runValidators: true,
      }
    );

    if (!updatedTask) {
      return res.status(404).json({
        message: "Task not found or access denied",
      });
    }

    res.json(updatedTask);
  } catch (error) {
    res.status(400).json({
      message: "Unable to update task",
    });
  }
});

// DELETE: Delete only a task owned by the logged-in user
router.delete("/:id", async (req, res) => {
  try {
    // Check whether the task ID is valid
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "Invalid task ID",
      });
    }

    // Delete only the logged-in user's task
    const deletedTask = await Task.findOneAndDelete({
      _id: req.params.id,
      user: req.userId,
    });

    if (!deletedTask) {
      return res.status(404).json({
        message: "Task not found or access denied",
      });
    }

    res.json({
      message: "Task deleted successfully",
    });
  } catch (error) {
    res.status(500).json({
      message: "Unable to delete task",
    });
  }
});

module.exports = router;
