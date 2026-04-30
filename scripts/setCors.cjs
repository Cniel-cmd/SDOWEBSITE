const { Storage } = require('@google-cloud/storage');
const path = require('path');

async function main() {
  try {
    // adjust this path if your service account is elsewhere
    const keyPath = path.resolve('c:/Users/christoper/Downloads/queuing-system-60e77-8287385b2fed.json');
    const bucketName = 'queuing-system-60e77.appspot.com';

    const storage = new Storage({ keyFilename: keyPath });
    const bucket = storage.bucket(bucketName);

    const cors = [
      {
        origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
        method: ['GET', 'POST', 'PUT', 'HEAD', 'DELETE', 'OPTIONS'],
        responseHeader: ['Content-Type', 'x-goog-resumable', 'x-goog-meta-', 'Authorization'],
        maxAgeSeconds: 3600,
      },
    ];

    console.log('Setting CORS on bucket', bucketName);
    // Some library versions expose setCors, others use setMetadata with cors field.
    if (typeof bucket.setCors === 'function') {
      await bucket.setCors(cors);
    } else {
      await bucket.setMetadata({ cors });
    }
    console.log('CORS successfully updated.');
  } catch (err) {
    console.error('Failed to set CORS:', err);
    process.exitCode = 1;
  }
}

main();
