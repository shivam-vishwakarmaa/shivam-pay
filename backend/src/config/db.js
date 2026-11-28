const mongoose = require('mongoose');

async function dropStaleUserIndexes() {
    try {
        const usersCol = mongoose.connection.db.collection('users');
        const indexes = await usersCol.indexes();
        for (const idx of indexes) {
            // Earlier schema revisions created a unique `upiId_1` index on users;
            // User documents no longer define `upiId`, so that leftover index causes
            // E11000 { upiId: null } on every second signup.
            if (idx.key && Object.prototype.hasOwnProperty.call(idx.key, 'upiId')) {
                await usersCol.dropIndex(idx.name);
                console.log(`🧹 Dropped stale legacy index "${idx.name}" from users collection.`);
            }
        }
    } catch (err) {
        if (err.codeName !== 'NamespaceNotFound' && err.code !== 26) {
            console.warn('⚠️ Index cleanup check skipped:', err.message);
        }
    }
}

const connectDB = async () => {
    const mongoUri = process.env.MONGODB_URI;

    if (!mongoUri) {
        console.error('❌ Fatal Startup Error: MONGODB_URI environment variable is not set. Refusing to start without a secure database connection string.');
        process.exit(1);
    }

    try {
        console.log('🔄 Attempting connection to MongoDB...');
        await mongoose.connect(mongoUri, {
            serverSelectionTimeoutMS: 5000,
        });
        console.log('✅ MongoDB Connected successfully!');
        await dropStaleUserIndexes();
    } catch (err) {
        console.warn('⚠️ MongoDB connection unreachable:', err.message || err.code);
        
        // Non-production fallback
        if (process.env.NODE_ENV !== 'production') {
            console.warn('⚠️ [LOCAL DEV WARNING] Attempting fallback to Zero-Configuration In-Memory MongoDB Engine for local testing...');
            try {
                // A single-node replica set, not a standalone MongoMemoryServer:
                // multi-document session.withTransaction() calls require a replica
                // set oplog to exist at all, even locally. Atlas gives you this by
                // default (even on the free M0 tier); this fallback mirrors that
                // so transactional code paths behave the same in dev as in prod.
                const { MongoMemoryReplSet } = require('mongodb-memory-server');
                const mongoServer = await MongoMemoryReplSet.create({
                    replSet: { count: 1, storageEngine: 'wiredTiger' },
                    instanceOpts: [{ dbName: 'shivampay' }]
                });
                const memoryUri = mongoServer.getUri();
                await mongoose.connect(memoryUri);
                console.log('🚀 [LOCAL DEV WARNING] In-Memory MongoDB (single-node replica set) Connected! Transactions enabled. Do not use this in production.');
            } catch (memErr) {
                console.error('❌ Fatal: Failed to connect to any MongoDB engine:', memErr.message);
                process.exit(1);
            }
        } else {
            console.error('❌ Fatal Startup Error: MongoDB connection failed in production mode.');
            process.exit(1);
        }
    }
};

module.exports = connectDB;
