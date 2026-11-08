// Optional, read-only source export. Firebase Admin belongs only to this migration tool.
const { createRequire } = require('node:module');
const fs = require('node:fs/promises');
const path = require('node:path');
async function main() {
  let admin;
  try {
    admin = require('firebase-admin');
  } catch {
    try {
      admin = createRequire(
        path.join(process.env.LEARNJP_FLUTTER_SOURCE || 'C:/GR1/learn_jp', 'package.json'),
      )('firebase-admin');
    } catch {
      throw Error(
        'Cần firebase-admin cho công cụ xuất. Cài như dev dependency hoặc đặt LEARNJP_FLUTTER_SOURCE đến dự án cũ.',
      );
    }
  }
  const projectId = process.env.FIREBASE_SOURCE_PROJECT;
  if (!projectId)
    throw Error(
      'Đặt FIREBASE_SOURCE_PROJECT đúng project nguồn. Dùng Application Default Credentials hoặc GOOGLE_APPLICATION_CREDENTIALS ở môi trường tin cậy.',
    );
  admin.initializeApp({ credential: admin.credential.applicationDefault(), projectId });
  const db = admin.firestore(),
    users = [];
  let pageToken;
  do {
    const page = await admin.auth().listUsers(1000, pageToken);
    for (const u of page.users) {
      if (!u.email) continue;
      const [profile, stats] = await Promise.all([
        db.collection('school_profiles').doc(u.uid).get(),
        db.collection('user_stats').doc(u.uid).get(),
      ]);
      users.push({
        uid: u.uid,
        email: u.email,
        profile: profile.data() || null,
        stats: stats.data() || {},
        progressV1: stats.data()?.progressV1 || {},
      });
    }
    pageToken = page.pageToken;
  } while (pageToken);
  const questions = (await db.collection('questions').get()).docs.map((d) => ({
    id: d.id,
    data: d.data(),
  }));
  const [catalog, tickets] = await Promise.all([
    db.collection('learning_paths').doc('n5').get(),
    db.collection('tickets').get(),
  ]);
  await fs.mkdir('.local/migration', { recursive: true });
  const file = path.resolve('.local/migration/firestore-export-' + Date.now() + '.json');
  await fs.writeFile(
    file,
    JSON.stringify(
      {
        format: 'learnjp-firestore-v1',
        projectId,
        exportedAt: new Date().toISOString(),
        users,
        questions,
        catalog: catalog.data() || null,
        tickets: tickets.docs.map((d) => ({ id: d.id, data: d.data() })),
      },
      null,
      2,
    ),
  );
  console.log(
    'Đã xuất read-only: ' +
      file +
      '\n' +
      users.length +
      ' tài khoản; ' +
      questions.length +
      ' câu hỏi. Không xuất mật khẩu, private key hoặc token.',
  );
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
