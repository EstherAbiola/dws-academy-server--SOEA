import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

/**
 * A hybrid programme (the 3-month ₦350k or the 12-month ₦500k Professional Year).
 *
 * A programme is not content of its own: it grants access to the courses tagged
 * with a `programmeModule` number (1-11), unlocking them in blocks as instalments
 * come in (`unlockSchedule`). Rows are created and kept up to date by
 * `ensureProgrammes()` in services/programmes.js.
 */
const Programme = sequelize.define(
  "Programme",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    slug: { type: DataTypes.STRING, allowNull: false, unique: true },
    name: { type: DataTypes.STRING, allowNull: false },
    durationMonths: { type: DataTypes.INTEGER, allowNull: false },
    // Whole naira, like Payment.amount.
    price: { type: DataTypes.INTEGER, allowNull: false },
    instalmentCount: { type: DataTypes.INTEGER, allowNull: false },
    // What each instalment charges on Paystack (₦166,667 for ₦500k over three).
    instalmentAmount: { type: DataTypes.INTEGER, allowNull: false },
    // One array of module numbers per instalment, e.g. [[1,2,3],[4,5,6,7],[8,9,10,11]].
    unlockSchedule: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
    // Paystack payment page slugs: { full: "...", instalment: "..." }.
    paystackPages: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
    active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  },
  { tableName: "programmes", timestamps: true },
);

export default Programme;
