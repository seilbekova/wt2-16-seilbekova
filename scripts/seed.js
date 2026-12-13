'use strict';

// npm run seed — adds one seed record with the student's name and ID
// (personal element required by the course rules).

const { calculate } = require('../lib/calculator');
const storage = require('../lib/storage');
const student = require('../lib/student');

async function main() {
  const input = { bpm: 120, timeSignature: '4/4', bars: 8 };
  const result = calculate(input);
  const record = await storage.addRecord(
    { ...input, note: `Seed record by ${student.fullName}, student ID ${student.studentId}` },
    result,
  );
  console.log('Seed record added:', record.id);
}

main().catch((err) => {
  console.error('Seeding failed:', err.message);
  process.exitCode = 1;
});