import mongoose from "mongoose";
import { MODELS } from "../constants/models";
import { toJSONOptions } from "./schemaOptions";

export interface IOrganization {
  name: string;
}

const organizationSchema = new mongoose.Schema<IOrganization>(
  {
    name: { type: String, required: true, trim: true, unique: true },
  },
  { timestamps: true, toJSON: toJSONOptions },
);

export default mongoose.model<IOrganization>(
  MODELS.ORGANIZATION,
  organizationSchema,
);
