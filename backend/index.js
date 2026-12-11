
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
require("dotenv").config();

const taskRoutes = require("./routes/taskRoutes");
const authRoutes = require("./routes/authRoutes");
console.log("Task routes loaded:", typeof taskRoutes);
const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Welcome route
app.get("/", (req, res) => {
    res.send("Welcome to TaskFlow API!");
});

// Task API routes
app.use("/api/tasks", taskRoutes);
app.use("/api/auth", authRoutes);
app.get("/api/tasks/test-direct", (req, res) => {
    res.send("Direct test route works!");
});

// Connect MongoDB and start server
mongoose.connect(process.env.MONGO_URI)
    .then(() => {
        console.log("MongoDB Atlas connected successfully!");

        const PORT = process.env.PORT || 5000;

        app.listen(PORT, () => {
            console.log(`TaskFlow server running on port ${PORT}`);
        });
    })
    .catch((error) => {
        console.error("MongoDB connection error:", error.message);
    });
