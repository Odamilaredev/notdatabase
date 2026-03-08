import React, { useState, useEffect } from 'react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip,
  ResponsiveContainer 
} from 'recharts';

const Dashboard: React.FC = () => {
  const [stats, setStats] = useState({
    collections: 0,
    documents: 0,
    queriesPerSecond: 0,
    cacheHitRate: 0
  });

  const [recentQueries, setRecentQueries] = useState([]);

  useEffect(() => {
    // Fetch real-time stats via WebSocket
    const ws = new WebSocket('ws://localhost:3000/stats');
    
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      setStats(data.stats);
      setRecentQueries(data.queries);
    };

    return () => ws.close();
  }, []);

  return (
    <div style={{
      background: '#0f172a',
      minHeight: '100vh',
      color: '#f8fafc',
      padding: '2rem'
    }}>
      {/* Header */}
      <div style={{
        borderBottom: '2px solid #334155',
        paddingBottom: '1rem',
        marginBottom: '2rem'
      }}>
        <h1 style={{
          color: '#6366f1',
          fontSize: '2rem',
          fontWeight: 'bold',
          margin: 0
        }}>
          NotDatabase Dashboard
        </h1>
        <p style={{ color: '#94a3b8', marginTop: '0.5rem' }}>
          Real-time database monitoring and management
        </p>
      </div>

      {/* Stats Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: '1rem',
        marginBottom: '2rem'
      }}>
        {[
          { label: 'Collections', value: stats.collections, color: '#6366f1' },
          { label: 'Documents', value: stats.documents, color: '#06b6d4' },
          { label: 'Queries/sec', value: stats.queriesPerSecond, color: '#10b981' },
          { label: 'Cache Hit Rate', value: `${stats.cacheHitRate}%`, color: '#f59e0b' }
        ].map(stat => (
          <div key={stat.label} style={{
            background: '#1e293b',
            borderRadius: '0.5rem',
            padding: '1.5rem',
            borderLeft: `4px solid ${stat.color}`
          }}>
            <div style={{ color: '#94a3b8', fontSize: '0.875rem' }}>
              {stat.label}
            </div>
            <div style={{
              color: '#f8fafc',
              fontSize: '2rem',
              fontWeight: 'bold',
              marginTop: '0.5rem'
            }}>
              {stat.value}
            </div>
          </div>
        ))}
      </div>

      {/* Performance Chart */}
      <div style={{
        background: '#1e293b',
        borderRadius: '0.5rem',
        padding: '1.5rem',
        marginBottom: '2rem'
      }}>
        <h2 style={{
          color: '#f8fafc',
          fontSize: '1.25rem',
          marginBottom: '1rem'
        }}>
          Query Performance (Last 24h)
        </h2>
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={recentQueries}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey="time" stroke="#94a3b8" />
            <YAxis stroke="#94a3b8" />
            <Tooltip 
              contentStyle={{ 
                background: '#1e293b', 
                border: '1px solid #334155',
                borderRadius: '0.375rem'
              }}
            />
            <Area 
              type="monotone" 
              dataKey="queries" 
              stroke="#6366f1" 
              fill="#6366f1" 
              fillOpacity={0.1}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Collections Table */}
      <div style={{
        background: '#1e293b',
        borderRadius: '0.5rem',
        padding: '1.5rem'
      }}>
        <h2 style={{
          color: '#f8fafc',
          fontSize: '1.25rem',
          marginBottom: '1rem'
        }}>
          Collections
        </h2>
        <table style={{
          width: '100%',
          borderCollapse: 'collapse'
        }}>
          <thead>
            <tr style={{ borderBottom: '2px solid #334155' }}>
              <th style={{ textAlign: 'left', padding: '0.75rem', color: '#94a3b8' }}>
                Name
              </th>
              <th style={{ textAlign: 'left', padding: '0.75rem', color: '#94a3b8' }}>
                Documents
              </th>
              <th style={{ textAlign: 'left', padding: '0.75rem', color: '#94a3b8' }}>
                Indexes
              </th>
              <th style={{ textAlign: 'left', padding: '0.75rem', color: '#94a3b8' }}>
                Size
              </th>
              <th style={{ textAlign: 'left', padding: '0.75rem', color: '#94a3b8' }}>
                Last Query
              </th>
            </tr>
          </thead>
          <tbody>
            {['users', 'posts', 'comments'].map(collection => (
              <tr key={collection} style={{ borderBottom: '1px solid #334155' }}>
                <td style={{ padding: '0.75rem', color: '#6366f1' }}>
                  {collection}
                </td>
                <td style={{ padding: '0.75rem', color: '#f8fafc' }}>
                  1,234
                </td>
                <td style={{ padding: '0.75rem' }}>
                  <span style={{
                    background: '#334155',
                    color: '#06b6d4',
                    padding: '0.25rem 0.5rem',
                    borderRadius: '0.25rem',
                    fontSize: '0.875rem'
                  }}>
                    3 indexes
                  </span>
                </td>
                <td style={{ padding: '0.75rem', color: '#94a3b8' }}>
                  2.1 MB
                </td>
                <td style={{ padding: '0.75rem', color: '#94a3b8' }}>
                  2 minutes ago
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Dashboard;