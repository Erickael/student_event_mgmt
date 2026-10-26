import { useCallback, useEffect, useState } from "react";
import { Button } from "../components/ui/button";
import PortalHeader from "../components/PortalHeader";
import { ApiError, getConnections, respondToConnection } from "../lib/api";
import { useAuth } from "../lib/auth-context";

type ConnectionItem = {
  id: number;
  requesterId: number;
  receiverId: number;
  status: "pending" | "accepted" | "rejected";
  requesterName: string;
  receiverName: string;
};

export default function NetworkPage() {
  const { user } = useAuth();
  const [connections, setConnections] = useState<ConnectionItem[]>([]);
  const [network, setNetwork] = useState<Array<{ id: number; userId: number; name: string }>>([]);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      const result = await getConnections();
      setConnections(result.connections);
      setNetwork(result.network);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to load your network.");
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  const respond = async (connection: ConnectionItem, status: "accepted" | "rejected") => {
    setBusyId(connection.id);
    setError("");
    setNotice("");
    try {
      const result = await respondToConnection(connection.id, status);
      setNotice(result.message);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to update this request.");
    } finally {
      setBusyId(null);
    }
  };

  const incoming = connections.filter(
    (connection) =>
      connection.status === "pending" && connection.receiverId === user?.id,
  );
  const outgoing = connections.filter(
    (connection) =>
      connection.status === "pending" && connection.requesterId === user?.id,
  );

  return (
    <div className="min-h-screen bg-background">
      <PortalHeader />
      <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-8">
          <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-accent">Alumni community</p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">My network</h1>
          <p className="mt-2 text-muted-foreground">Manage requests and keep in touch with fellow alumni.</p>
        </header>
        {notice && <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
        {error && <p role="alert" className="mb-4 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}

        <section className="mb-7">
          <h2 className="mb-3 text-xl font-semibold">Connections ({network.length})</h2>
          {network.length === 0 ? (
            <p className="rounded-2xl bg-card p-5 text-sm text-muted-foreground ring-1 ring-foreground/10">
              Your accepted connections will appear here. Browse the alumni directory to connect.
            </p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {network.map((person) => (
                <li key={person.id} className="rounded-2xl bg-card p-4 font-medium ring-1 ring-foreground/10">{person.name}</li>
              ))}
            </ul>
          )}
        </section>
        <div className="grid gap-6 lg:grid-cols-2">
          <section>
            <h2 className="mb-3 text-xl font-semibold">Incoming requests ({incoming.length})</h2>
            <ul className="space-y-3">
              {incoming.map((connection) => (
                <li key={connection.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
                  <span className="font-medium">{connection.requesterName}</span>
                  <div className="flex gap-2">
                    <Button size="sm" isDisabled={busyId === connection.id} onPress={() => void respond(connection, "accepted")}>Accept</Button>
                    <Button size="sm" variant="outline" isDisabled={busyId === connection.id} onPress={() => void respond(connection, "rejected")}>Decline</Button>
                  </div>
                </li>
              ))}
              {incoming.length === 0 && <li className="rounded-2xl bg-card p-4 text-sm text-muted-foreground ring-1 ring-foreground/10">No incoming requests.</li>}
            </ul>
          </section>
          <section>
            <h2 className="mb-3 text-xl font-semibold">Sent requests ({outgoing.length})</h2>
            <ul className="space-y-3">
              {outgoing.map((connection) => (
                <li key={connection.id} className="flex items-center justify-between gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10">
                  <span className="font-medium">{connection.receiverName}</span>
                  <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">Pending</span>
                </li>
              ))}
              {outgoing.length === 0 && <li className="rounded-2xl bg-card p-4 text-sm text-muted-foreground ring-1 ring-foreground/10">No pending sent requests.</li>}
            </ul>
          </section>
        </div>
      </main>
    </div>
  );
}
