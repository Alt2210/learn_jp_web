import 'dotenv/config';
import mongoose from 'mongoose';
async function main() {
  const email = process.argv[2]?.toLowerCase();
  if (!email) throw Error('Cách dùng: npm run admin -- email@example.com');
  await mongoose.connect(
    process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/learnjp?replicaSet=rs0',
  );
  try {
    const result = await mongoose.connection
      .collection('users')
      .updateOne({ email }, { $set: { role: 'admin' } });
    if (!result.matchedCount) throw Error('Tài khoản chưa tồn tại. Hãy đăng ký trên web trước.');
    console.log('Đã gán quyền admin cho tài khoản được chỉ định.');
  } finally {
    await mongoose.disconnect();
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
