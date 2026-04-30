const { Storage } = require('@google-cloud/storage');
const path = require('path');

async function main() {
  try {
    const keyPath = path.resolve('c:/Users/christoper/Downloads/queuing-system-60e77-8287385b2fed.json');
    const storage = new Storage({ keyFilename: keyPath });
    const [buckets] = await storage.getBuckets();
    console.log('Buckets accessible to service account:');
    buckets.forEach(b => console.log('-', b.name));
  } catch (err) {
    console.error('Failed to list buckets:', err);
    process.exitCode = 1;
  }
}

main();
