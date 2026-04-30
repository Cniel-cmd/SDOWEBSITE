const admin = require('firebase-admin');
const path = require('path');

async function main() {
  try {
    const keyPath = path.resolve('c:/Users/christoper/Downloads/queuing-system-60e77-8287385b2fed.json');
    const serviceAccount = require(keyPath);

    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount)
    });

    const db = admin.firestore();
    const docRef = db.collection('system_settings').doc('display_video');
    const url = 'https://drive.google.com/uc?export=download&id=1ba74ghGzH1eFuxJvd-P9i1OvsufnJHZv';

    await docRef.set({ url, storagePath: null }, { merge: true });
    console.log('Display video URL set to:', url);
  } catch (err) {
    console.error('Failed to set display video URL:', err);
    process.exitCode = 1;
  }
}

main();
