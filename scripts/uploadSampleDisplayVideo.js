const fs = require('fs');
const path = require('path');
const { initializeApp } = require('firebase/app');
const { getStorage, ref, uploadBytesResumable, getDownloadURL } = require('firebase/storage');
const { getFirestore, doc, setDoc } = require('firebase/firestore');
const config = require('../firebase-applet-config.json');

async function downloadSample(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch sample: ${res.status}`);
  const arrayBuffer = await res.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

async function main() {
  try {
    const sampleUrl = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';
    console.log('Initializing Firebase...');
    const app = initializeApp(config);
    const storage = getStorage(app);
    const db = getFirestore(app);

    console.log('Downloading sample video...');
    const data = await downloadSample(sampleUrl);
    const fileName = `sample-${Date.now()}.mp4`;
    const storagePath = `display_videos/${fileName}`;
    const storageRef = ref(storage, storagePath);

    console.log('Uploading to Storage at', storagePath);
    const uploadTask = uploadBytesResumable(storageRef, data);

    await new Promise((resolve, reject) => {
      uploadTask.on('state_changed', (snapshot) => {
        const percent = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
        process.stdout.write(`\rUpload: ${Math.round(percent)}%`);
      }, (err) => reject(err), () => resolve());
    });

    console.log('\nGetting download URL...');
    const url = await getDownloadURL(uploadTask.snapshot.ref);
    console.log('Download URL:', url);

    console.log('Saving display_video doc...');
    const docRef = doc(db, 'system_settings', 'display_video');
    await setDoc(docRef, { url, storagePath }, { merge: true });

    console.log('Done.');
  } catch (err) {
    console.error('Error:', err);
    process.exitCode = 1;
  }
}

main();
