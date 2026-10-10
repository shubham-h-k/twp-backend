import mongoose from "mongoose";
import { describe, it, expect } from "vitest";
import "../models";
import { MODELS } from "../constants/models";

describe("models", () => {
  it("registers every model listed in MODELS", () => {
    const registered = mongoose.modelNames().sort();
    const expected = Object.values(MODELS).sort();

    expect(registered).toEqual(expected);
  });

  it.each(mongoose.modelNames())(
    "every ref in %s points to a registered model",
    (modelName) => {
      const registered = mongoose.modelNames();
      const schema = mongoose.model(modelName).schema;

      schema.eachPath((path: string, schemaType: mongoose.SchemaType) => {
        const ref = schemaType.options?.ref;
        if (ref) {
          expect(registered, `${modelName}.${path} refs "${ref}"`).toContain(
            ref,
          );
        }
      });
    },
  );

  it.each(mongoose.modelNames())(
    "%s returns id and omits _id and __v",
    (modelName) => {
      const Model = mongoose.model(modelName);
      const doc = new Model({}); // create a document
      const json = doc.toJSON(); // serialize that document

      expect(json).toHaveProperty("id");
      expect(json).not.toHaveProperty("_id");
      expect(json).not.toHaveProperty("__v");
    },
  );
});
