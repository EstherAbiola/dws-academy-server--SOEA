import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";
import ProgrammeEnrollment from "./ProgrammeEnrollment.js";

/**
 * Every payment credited to a programme enrolment, from Paystack or recorded by
 * an admin. `reference` is unique, so a webhook delivered twice is only counted once.
 */
const ProgrammePayment = sequelize.define(
  "ProgrammePayment",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    programmeEnrollmentId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: { model: "programme_enrollments", key: "id" },
    },
    reference: { type: DataTypes.STRING, allowNull: false, unique: true },
    // "full", "instalment", "balance" or "admin".
    kind: { type: DataTypes.STRING, allowNull: false },
    // Whole naira credited towards the price (Paystack fees excluded).
    amount: { type: DataTypes.INTEGER, allowNull: false },
    // What Paystack actually collected, in kobo, fees included.
    amountChargedKobo: { type: DataTypes.BIGINT, allowNull: false, defaultValue: 0 },
    // "pending" until Paystack confirms, then "success".
    status: { type: DataTypes.STRING, allowNull: false, defaultValue: "success" },
    paidAt: { type: DataTypes.DATE, allowNull: true },
    channel: { type: DataTypes.STRING, allowNull: false, defaultValue: "" },
    recordedBy: { type: DataTypes.UUID, allowNull: true },
    note: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    metadata: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  },
  { tableName: "programme_payments", timestamps: true },
);

ProgrammeEnrollment.hasMany(ProgrammePayment, {
  foreignKey: "programmeEnrollmentId",
  onDelete: "CASCADE",
});
ProgrammePayment.belongsTo(ProgrammeEnrollment, { foreignKey: "programmeEnrollmentId" });

export default ProgrammePayment;
