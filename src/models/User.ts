import mongoose from "mongoose";
import { ROLE, Role, ROLES } from "../constants/roles";
import { MODELS } from "../constants/models";
import { toJSONOptions } from "./schemaOptions";

export interface IUser {
  name: string;
  email: string;
  password?: string;
  role: Role;
  organization?: mongoose.Types.ObjectId;
}

const userSchema = new mongoose.Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: true, select: false },
    role: { type: String, required: true, enum: ROLES },
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: MODELS.ORGANIZATION,
      required: function (this: IUser) {
        return this.role === ROLE.ORG_STAFF;
      },
      validate: {
        validator: function (this: IUser) {
          return this.role !== ROLE.CASEWORKER;
        },
        message: "Caseworkers can't have an organization",
      },
    },
  },
  { timestamps: true, toJSON: toJSONOptions },
);

export default mongoose.model<IUser>(MODELS.USER, userSchema);
