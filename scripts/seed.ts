import mongoose from "mongoose";
import { env } from "../src/config/env";
import { Application, Employee, User, Organization } from "../src/models";
import { hashPassword } from "../src/utils/hashPassword";
import { ROLE } from "../src/constants/roles";
import { APPLICATION_STATUS } from "../src/constants/application.status";

const ALLOWED_DB = "twp_dev";
const DEMO_PASSWORD = "Demo@1234";

async function main() {
  if (!process.argv.includes("--confirm")) {
    console.error(
      "Refusing to run: this deletes ALL data in the database. To proceed: npm run db:seed -- --confirm",
    );
    process.exitCode = 1;
    return;
  }
  try {
    await mongoose.connect(env.MONGO_URI);

    const dbName = mongoose.connection.name;

    console.log(
      `Connected to database "${dbName}" on ${mongoose.connection.host}`,
    );

    if (dbName !== ALLOWED_DB) {
      console.error(
        `Refusing to seed "${dbName}": only "${ALLOWED_DB}" may be wiped and reseeded.`,
      );
      process.exitCode = 1;
      return;
    }

    // Clean database
    await Application.deleteMany({});
    await Employee.deleteMany({});
    await User.deleteMany({});
    await Organization.deleteMany({});

    await Promise.all([
      User.syncIndexes(),
      Organization.syncIndexes(),
      Employee.syncIndexes(),
      Application.syncIndexes(),
    ]);

    const hash = await hashPassword(DEMO_PASSWORD);

    // Insert documents
    const caseworker1 = await User.create({
      name: "Daniel Osei",
      email: "daniel@caseworker.example",
      role: ROLE.CASEWORKER,
      password: hash,
    });

    const caseworker2 = await User.create({
      name: "Mei Tanaka",
      email: "mei@caseworker.example",
      role: ROLE.CASEWORKER,
      password: hash,
    });

    const org1 = await Organization.create({ name: "Brightlane Logistics" });
    const org2 = await Organization.create({ name: "Cedarfield Engineering" });

    const orgStaff1 = await User.create({
      name: "Anika Verma",
      email: "anika@brightlane.example",
      role: ROLE.ORG_STAFF,
      organization: org1._id,
      password: hash,
    });

    const orgStaff2 = await User.create({
      name: "Sofia Marin",
      email: "sofia@cedarfield.example",
      role: ROLE.ORG_STAFF,
      organization: org2._id,
      password: hash,
    });

    const orgStaff3 = await User.create({
      name: "Tom Reilly",
      email: "tom@brightlane.example",
      role: ROLE.ORG_STAFF,
      organization: org1._id,
      password: hash,
    });

    const emp1 = await Employee.create({
      firstName: "Arjun",
      lastName: "Mehta",
      email: "arjun.mehta@mail.example",
      nationality: "IN",
      birthDate: "1992-04-17",
      passportNumber: "TEST10001",
      organization: org1._id,
    });

    const emp2 = await Employee.create({
      firstName: "Lucía",
      lastName: "Fernández",
      email: "lucia.f@mail.example",
      nationality: "MX",
      birthDate: "1995-09-03",
      passportNumber: "TEST10002",
      organization: org1._id,
    });

    const emp3 = await Employee.create({
      firstName: "Kwame",
      lastName: "Mensah",
      nationality: "GH",
      birthDate: "1988-12-21",
      passportNumber: "TEST10003",
      organization: org1._id,
    });

    const emp4 = await Employee.create({
      firstName: "Nguyen",
      lastName: "Thi Lan",
      nationality: "VN",
      birthDate: "1997-06-30",
      organization: org1._id,
    });

    await Employee.create({
      firstName: "Arjun",
      lastName: "Mehta",
      email: "arjun.mehta@mail.example",
      nationality: "IN",
      birthDate: "1992-04-17",
      passportNumber: "TEST20001",
      organization: org2._id,
    });

    const emp5 = await Employee.create({
      firstName: "Elif",
      lastName: "Yilmaz",
      email: "elif.y@mail.example",
      nationality: "TR",
      birthDate: "1993-02-11",
      passportNumber: "TEST20002",
      organization: org2._id,
    });

    const emp6 = await Employee.create({
      firstName: "Rafael",
      lastName: "Souza",
      email: "rafael.souza@mail.example",
      nationality: "BR",
      birthDate: "1990-08-25",
      passportNumber: "TEST20003",
      organization: org2._id,
    });

    await Application.create({
      employee: emp1._id,
      organization: org1._id,
      status: APPLICATION_STATUS.APPROVED,
      caseworker: caseworker1._id,
      createdBy: orgStaff1._id,
    });

    await Application.create({
      employee: emp2._id,
      organization: org1._id,
      status: APPLICATION_STATUS.UNDER_REVIEW,
      caseworker: caseworker1._id,
      createdBy: orgStaff1._id,
    });

    await Application.create({
      employee: emp3._id,
      organization: org1._id,
      status: APPLICATION_STATUS.SUBMITTED,
      createdBy: orgStaff3._id,
    });

    await Application.create({
      employee: emp4._id,
      organization: org1._id,
      status: APPLICATION_STATUS.DRAFT,
      createdBy: orgStaff1._id,
    });

    await Application.create({
      employee: emp5._id,
      organization: org2._id,
      status: APPLICATION_STATUS.REJECTED,
      caseworker: caseworker2._id,
      createdBy: orgStaff2._id,
    });
    await Application.create({
      employee: emp6._id,
      organization: org2._id,
      status: APPLICATION_STATUS.SUBMITTED,
      createdBy: orgStaff2._id,
    });

    // Summary
    const [orgCount, userCount, employeeCount, applicationCount] =
      await Promise.all([
        Organization.countDocuments(),
        User.countDocuments(),
        Employee.countDocuments(),
        Application.countDocuments(),
      ]);

    console.log(`
Seed complete:
  ${orgCount} organizations
  ${userCount} users
  ${employeeCount} employees
  ${applicationCount} applications

Demo logins (password: ${DEMO_PASSWORD}):
  Org staff (Brightlane): anika@brightlane.example, tom@brightlane.example
  Org staff (Cedarfield): sofia@cedarfield.example
  Caseworkers:            daniel@caseworker.example, mei@caseworker.example
`);
  } catch (err) {
    console.error(err);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

main();
