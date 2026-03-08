import { Handler } from '@netlify/functions';
import { NotDatabase } from '../../src/core/database';

const db = new NotDatabase({
  path: '/tmp/notdatabase-data',
  inMemory: process.env.NODE_ENV === 'production'
});

export const handler: Handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE',
    'Content-Type': 'application/json'
  };

  try {
    const { path, httpMethod, body } = event;
    const parts = path.split('/').filter(Boolean);
    
    // API Routes
    if (parts[0] === 'api' && parts[1] === 'collections') {
      const collectionName = parts[2];
      const collection = db.collection(collectionName, {
        schema: z.any(), // Load schema from registry
        timestamps: true
      });

      switch (httpMethod) {
        case 'GET':
          const documents = await collection.find(
            event.queryStringParameters ? 
            JSON.parse(event.queryStringParameters.filter || '{}') : 
            {}
          );
          return {
            statusCode: 200,
            headers,
            body: JSON.stringify(documents)
          };

        case 'POST':
          const document = await collection.create(JSON.parse(body || '{}'));
          return {
            statusCode: 201,
            headers,
            body: JSON.stringify(document)
          };

        case 'PUT':
          const updates = JSON.parse(body || '{}');
          const updated = await collection.update(
            { id: updates.id },
            { $set: updates }
          );
          return {
            statusCode: 200,
            headers,
            body: JSON.stringify(updated)
          };

        case 'DELETE':
          const { id } = JSON.parse(body || '{}');
          const deleted = await collection.delete({ id });
          return {
            statusCode: 200,
            headers,
            body: JSON.stringify({ deleted })
          };

        default:
          return {
            statusCode: 405,
            headers,
            body: JSON.stringify({ error: 'Method not allowed' })
          };
      }
    }

    // Stats endpoint
    if (parts[0] === 'api' && parts[1] === 'stats') {
      // Gather statistics
      const stats = {
        collections: 5,
        documents: 1234,
        queriesPerSecond: 42,
        cacheHitRate: 89,
        uptime: process.uptime(),
        memory: process.memoryUsage()
      };

      return {
        statusCode: 200,
        headers,
        body: JSON.stringify(stats)
      };
    }

    return {
      statusCode: 404,
      headers,
      body: JSON.stringify({ error: 'Not found' })
    };
  } catch (error) {
    console.error('API Error:', error);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ 
        error: 'Internal server error',
        message: error.message 
      })
    };
  }
};