require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const session = require("express-session");
const path = require("path");
const cors = require("cors");
const multer = require("multer");
const fs = require("fs");
const Job = require("./models/job");

const app = express();

// middleware
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// session
app.use(
  session({
    secret: "jobanalyzersecret",
    resave: false,
    saveUninitialized: false
  })
);

// static frontend
app.use(express.static(path.join(__dirname, "public")));

// serve uploaded resumes
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// mongodb connection
async function seedJobs() {
  const count = await Job.countDocuments();
  if (count === 0) {
    await Job.insertMany([
      { jobTitle: 'Frontend Developer', company: 'TechWave', location: 'Hyderabad', requiredTechnicalSkills: ['HTML', 'CSS', 'JavaScript', 'React'], requiredSoftSkills: ['Communication', 'Teamwork'], description: 'Build responsive UI components', salary: '4LPA' },
      { jobTitle: 'Backend Developer', company: 'DataCloud', location: 'Bangalore', requiredTechnicalSkills: ['Node.js', 'Express', 'MongoDB', 'REST'], requiredSoftSkills: ['Problem Solving', 'Adaptability'], description: 'Develop APIs and database services', salary: '6LPA' },
      { jobTitle: 'Fullstack Engineer', company: 'CodeForge', location: 'Chennai', requiredTechnicalSkills: ['Node.js', 'React', 'MongoDB', 'DevOps'], requiredSoftSkills: ['Leadership', 'Creativity'], description: 'End-to-end application development', salary: '8LPA' },
      { jobTitle: 'Data Analyst', company: 'InsightPro', location: 'Pune', requiredTechnicalSkills: ['SQL', 'Python', 'Tableau', 'PowerBI'], requiredSoftSkills: ['Analytical Thinking', 'Attention to Detail'], description: 'Analyze data and prepare reports', salary: '5LPA' }
    ]);
    console.log('Sample jobs seeded');
  }
}

async function seedAdmin() {
  const User = require("./models/User");
  const existingAdmin = await User.findOne({ role: "admin" });
  if (existingAdmin) {
    return;
  }

  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    await User.create({
      name: "Admin",
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
      role: "admin"
    });
    console.log("Admin user created:", process.env.ADMIN_EMAIL);
    return;
  }

  await User.create({
    name: "Admin",
    email: "admin@jobanalyzer.com",
    password: "Admin@123",
    role: "admin"
  });
  console.log("Default admin user created: admin@jobanalyzer.com / Admin@123");
}

mongoose.connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/jobAnalyzer")
  .then(async () => {
    console.log("MongoDB Connected");
    await seedJobs();
    await seedAdmin();
  })
  .catch(err => console.log(err));

/* ---------- MULTER CONFIG ---------- */

// ensure uploads folder exists
if (!fs.existsSync("uploads")) {
  fs.mkdirSync("uploads");
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "uploads/");
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + path.extname(file.originalname));
  }
});

const upload = multer({ storage: storage });

/* ---------- ROUTES ---------- */

// user routes
app.use("/api/users", require("./routes/userRoutes"));

// job routes
app.use("/api", require("./routes/jobs"));
app.use("/api", require("./routes/jobRoutes"));

// profile routes
app.use("/api/profile", require("./routes/profile"));

// resume routes
app.use("/api/resume", require("./routes/resume"));

// analysis routes
app.use("/api/analysis", require("./routes/analysis"));

// admin routes
app.use("/api/admin", require("./routes/admin"));

// DEBUG: Check database state
app.get("/api/debug/status", async (req, res) => {
  try {
    const jobCount = await Job.countDocuments();
    const User = require("./models/User");
    const Profile = require("./models/Profile");
    const Resume = require("./models/Resume");
    const userCount = await User.countDocuments();
    const profileCount = await Profile.countDocuments();
    const resumeCount = await Resume.countDocuments();
    const jobs = await Job.find().select("jobTitle requiredTechnicalSkills requiredSoftSkills");
    
    res.json({
      jobsSeeded: jobCount,
      usersTotal: userCount,
      profilesTotal: profileCount,
      resumesTotal: resumeCount,
      sampleJobs: jobs.slice(0, 4)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DEBUG: Check current user profile & skills
app.get("/api/debug/mydata", async (req, res) => {
  try {
    if (!req.session.userId) {
      return res.status(401).json({ error: "Not logged in" });
    }

    const Profile = require("./models/Profile");
    const Resume = require("./models/Resume");
    const profile = await Profile.findOne({ userId: req.session.userId });
    const resume = await Resume.findOne({ userId: req.session.userId });

    res.json({
      userId: req.session.userId,
      profile: profile ? {
        id: profile._id,
        name: profile.name,
        skills: profile.skills,
        goal: profile.goal
      } : null,
      resume: resume ? {
        id: resume._id,
        technicalSkills: resume.technicalSkills,
        softSkills: resume.softSkills,
        filename: resume.filename
      } : null
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DEBUG: Test recommendations API
app.get("/api/debug/recommend-test", async (req, res) => {
  try {
    if (!req.session.userId) {
      return res.status(401).json({ error: "Not logged in" });
    }

    const Profile = require("./models/Profile");
    const Resume = require("./models/Resume");
    const profile = await Profile.findOne({ userId: req.session.userId });
    const resume = await Resume.findOne({ userId: req.session.userId });
    
    let userSkills = profile?.skills || [];
    if (userSkills.length === 0 && resume) {
      userSkills = [
        ...(resume.technicalSkills || []),
        ...(resume.softSkills || [])
      ].filter(Boolean);
    }

    const jobs = await Job.find().limit(10);
    
    res.json({
      userSkills,
      totalJobs: jobs.length,
      jobSample: jobs.map(j => ({
        title: j.jobTitle,
        tech: j.requiredTechnicalSkills,
        soft: j.requiredSoftSkills
      })),
      message: `User has ${userSkills.length} skills, ${jobs.length} jobs in DB`
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// server start
const PORT = 5000;

// FIX: Reseed jobs with correct skills
app.get("/api/debug/reseed-jobs", async (req, res) => {
  try {
    await Job.deleteMany({});
    const jobsData = [
      { jobTitle: 'Frontend Developer', company: 'TechWave', location: 'Hyderabad', requiredTechnicalSkills: ['HTML', 'CSS', 'JavaScript', 'React'], requiredSoftSkills: ['Communication', 'Teamwork'], description: 'Build responsive UI components', salary: '4LPA' },
      { jobTitle: 'Backend Developer', company: 'DataCloud', location: 'Bangalore', requiredTechnicalSkills: ['Node.js', 'Express', 'MongoDB', 'REST'], requiredSoftSkills: ['Problem Solving', 'Adaptability'], description: 'Develop APIs and database services', salary: '6LPA' },
      { jobTitle: 'Fullstack Engineer', company: 'CodeForge', location: 'Chennai', requiredTechnicalSkills: ['Node.js', 'React', 'MongoDB', 'DevOps'], requiredSoftSkills: ['Leadership', 'Creativity'], description: 'End-to-end application development', salary: '8LPA' },
      { jobTitle: 'Data Analyst', company: 'InsightPro', location: 'Pune', requiredTechnicalSkills: ['SQL', 'Python', 'Tableau', 'PowerBI'], requiredSoftSkills: ['Analytical Thinking', 'Attention to Detail'], description: 'Analyze data and prepare reports', salary: '5LPA' }
    ];
    await Job.insertMany(jobsData);
    res.json({ message: "Jobs reseeded successfully!", jobCount: jobsData.length, jobs: jobsData });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});