import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

/**
 * Remembers which scheduled emails have gone out, so the daily job never sends the
 * same reminder or nudge twice. `key` names the exact occasion, e.g.
 * "due-soon:<programmeEnrollmentId>:2" or "nudge-3:<userId>:2027-02-01".
 */
const EmailLog = sequelize.define(
  "EmailLog",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    key: { type: DataTypes.STRING, allowNull: false, unique: true },
    kind: { type: DataTypes.STRING, allowNull: false },
    userId: { type: DataTypes.UUID, allowNull: true },
    to: { type: DataTypes.STRING, allowNull: false, defaultValue: "" },
  },
  { tableName: "email_logs", timestamps: true },
);

export default EmailLog;
