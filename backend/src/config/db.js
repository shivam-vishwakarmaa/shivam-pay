const mongoose = require('mongoose');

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
