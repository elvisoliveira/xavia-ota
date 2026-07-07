import { useEffect, useState } from 'react';

import Layout from '../components/Layout';
import ProtectedRoute from '../components/ProtectedRoute';

interface Release {
  path: string;
  runtimeVersion: string;
  timestamp: string;
  size: number;
  commitHash: string | null;
  commitMessage: string | null;
}

export default function ReleasesPage() {
  const [releases, setReleases] = useState<Release[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    fetchReleases();
  }, []);

  const fetchReleases = async () => {
    try {
      const response = await fetch('/api/releases');
      if (!response.ok) {
        throw new Error('Failed to fetch releases');
      }
      const data = await response.json();
      setReleases(data.releases);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch releases');
    } finally {
      setLoading(false);
    }
  };

  const handleRollback = async (release: Release) => {
    const confirmed = window.confirm(
      `Rollback to this release?\n\nCommit: ${release.commitHash}\n\nThis will promote it to the active release with a new timestamp (and a new update id, so already-updated clients apply it too).`
    );
    if (!confirmed) return;

    const response = await fetch('/api/rollback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        path: release.path,
        runtimeVersion: release.runtimeVersion,
        commitHash: release.commitHash,
        commitMessage: release.commitMessage,
      }),
    });

    if (!response.ok) {
      setError('Rollback failed');
      return;
    }

    setStatus('Rollback successful');
    fetchReleases();
  };

  return (
    <ProtectedRoute>
      <Layout>
        <h1>
          Releases <button onClick={fetchReleases}>Refresh</button>
        </h1>

        {loading && <p>Loading...</p>}
        {error && <p className="error">{error}</p>}
        {status && <p className="status">{status}</p>}

        {!loading && !error && (
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Runtime Version</th>
                <th>Commit Hash</th>
                <th>Commit Message</th>
                <th>Timestamp (UTC)</th>
                <th>File Size</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {releases
                .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
                .map((release, index) => (
                  <tr key={release.path}>
                    <td>{release.path}</td>
                    <td>{release.runtimeVersion}</td>
                    <td className="truncate" title={release.commitHash ?? ''}>
                      {release.commitHash}
                    </td>
                    <td className="truncate" title={release.commitMessage ?? ''}>
                      {release.commitMessage}
                    </td>
                    <td>
                      {new Date(release.timestamp).toISOString().replace('T', ' ').slice(0, 16)}
                    </td>
                    <td>{formatFileSize(release.size)}</td>
                    <td>
                      {index === 0 ? (
                        <span className="tag">Active Release</span>
                      ) : (
                        <button className="danger" onClick={() => handleRollback(release)}>
                          Rollback to this release
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}
      </Layout>
    </ProtectedRoute>
  );
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}
