const mongoose = require('mongoose');

const MONGO_READY_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

function isValidMongoUri(uri) {
  if (!uri) return false;
  if (
    uri.includes('<username>') ||
    uri.includes('<password>') ||
    uri.includes('<cluster-url>')
  ) {
    return false;
  }
  return uri.startsWith('mongodb://') || uri.startsWith('mongodb+srv://');
}

function getDatabaseStatus(uri) {
  if (!isValidMongoUri(uri)) {
    return {
      configured: false,
      status: 'not_configured',
    };
  }
  return {
    configured: true,
    status: MONGO_READY_STATES[mongoose.connection.readyState] || 'unknown',
  };
}

let listenersAttached = false;
let retryTimer = null;

function attachConnectionListeners() {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on('connected', () => {
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
    console.log('MongoDB connected successfully.');
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected.');
  });

  mongoose.connection.on('error', (err) => {
    console.error('MongoDB connection error:', err.message);
  });
}

function scheduleRetry(uri, delayMs = 15000) {
  if (retryTimer || !isValidMongoUri(uri)) return;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    if (mongoose.connection.readyState === 0) {
      console.log('Retrying MongoDB connection...');
      connectDatabase(uri, { retryOnFail: true });
    }
  }, delayMs);
  if (typeof retryTimer.unref === 'function') {
    retryTimer.unref();
  }
}

async function connectDatabase(uri, { retryOnFail = true } = {}) {
  attachConnectionListeners();

  if (!isValidMongoUri(uri)) {
    console.warn(
      'MongoDB URI is not configured yet. Set MONGODB_URI in backend/.env to connect.'
    );
    return false;
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 8000,
    });
    return true;
  } catch (err) {
    // Never log the URI or credentials
    console.error('Initial MongoDB connection failed:', err.message);
    console.warn(
      'Server will keep running. API routes needing MongoDB will return 503 until connected.'
    );
    if (retryOnFail) {
      scheduleRetry(uri);
    }
    return false;
  }
}

async function disconnectDatabase() {
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

module.exports = {
  isValidMongoUri,
  getDatabaseStatus,
  connectDatabase,
  disconnectDatabase,
};
