import "dotenv/config";
import { connectDB } from "../config/db.js";
import sequelize from "../config/db.js";
import User from "../models/User.js";
import { setupCourseAssociations } from "../models/Course.js";
import "../models/Module.js";
import "../models/Lesson.js";
import "../models/Quiz.js";
import "../models/QuizAttempt.js";
import "../models/Enrollment.js";
import "../models/LessonProgress.js";
import "../models/Review.js";
import "../models/Testimonial.js";
import "../models/Faculty.js";
import "../models/Programme.js";
import "../models/ProgrammeEnrollment.js";
import "../models/ProgrammePayment.js";
import "../models/EmailLog.js";
import { ensureProgrammes } from "../services/programmes.js";

// Make sure associations are set up before syncing
setupCourseAssociations(User);

async function runSync() {
  try {
    console.log("Starting database sync...");
    await connectDB();
    await sequelize.sync({ alter: true });
    // The two hybrid programmes and their Paystack links (services/programmes.js).
    await ensureProgrammes();
    console.log("Database schema synced successfully via CI/CD!");
    process.exit(0);
  } catch (error) {
    console.error("Failed to sync database schema:", error);
    process.exit(1);
  }
}

runSync();
