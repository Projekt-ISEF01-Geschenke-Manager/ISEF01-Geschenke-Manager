export interface WichtelAssignment {
  giverId: string;
  receiverId: string;
}

export interface DrawAssignmentsOptions {
  maxAttempts?: number;
}

// Normalisiert ein Ausschlusspaar zu einem richtungsunabhaengigen Schluessel,
// damit die Pruefung pro Versuch mit einem Set in O(1) statt mit einem Scan
// der Ausschlussliste erfolgt.
function exclusionKey(idA: string, idB: string): string {
  return idA < idB ? `${idA}|${idB}` : `${idB}|${idA}`;
}

// Kryptographisch sicherer Zufallsindex 0..maxExclusive-1 (Web Crypto API,
// in Node und Edge verfuegbar) statt Math.random() - mit Rejection Sampling
// gegen Modulo-Bias, obwohl bei dieser kleinen Teilnehmerzahl irrelevant.
function secureRandomInt(maxExclusive: number): number {
  const maxUint32 = 0xffffffff;
  const rejectionLimit = maxUint32 - (maxUint32 % maxExclusive);
  let value: number;
  do {
    value = crypto.getRandomValues(new Uint32Array(1))[0];
  } while (value >= rejectionLimit);
  return value % maxExclusive;
}

// Fisher-Yates-Shuffle einer Kopie.
function shuffled<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Exakte Suche, falls das Zufallsverfahren nichts findet (#271). Eine gueltige
// Zuordnung ist ein perfektes Matching zwischen Schenkenden und Beschenkten
// (erlaubt = nicht selbst, nicht ausgeschlossen) - das laesst sich mit
// augmentierenden Pfaden (Kuhn) in polynomieller Zeit entscheiden. "null"
// heisst daher: es gibt wirklich keine Loesung, nicht nur "nicht gefunden".
// Reihenfolge der Schenkenden und der Kandidaten wird zufaellig gemischt, damit
// auch hier nicht immer dieselbe Zuordnung herauskommt.
function findAssignmentExactly(
  participantIds: string[],
  excludedPairs: Set<string>,
): WichtelAssignment[] | null {
  const candidates = new Map<string, string[]>();
  for (const giverId of participantIds) {
    candidates.set(
      giverId,
      shuffled(
        participantIds.filter(
          (receiverId) =>
            receiverId !== giverId &&
            !excludedPairs.has(exclusionKey(giverId, receiverId)),
        ),
      ),
    );
  }

  const giverOfReceiver = new Map<string, string>();

  const tryAssign = (giverId: string, visited: Set<string>): boolean => {
    for (const receiverId of candidates.get(giverId) ?? []) {
      if (visited.has(receiverId)) continue;
      visited.add(receiverId);
      const currentGiver = giverOfReceiver.get(receiverId);
      if (currentGiver === undefined || tryAssign(currentGiver, visited)) {
        giverOfReceiver.set(receiverId, giverId);
        return true;
      }
    }
    return false;
  };

  for (const giverId of shuffled(participantIds)) {
    if (!tryAssign(giverId, new Set())) return null;
  }

  const receiverOfGiver = new Map<string, string>();
  for (const [receiverId, giverId] of giverOfReceiver) {
    receiverOfGiver.set(giverId, receiverId);
  }
  return participantIds.map((giverId) => ({
    giverId,
    receiverId: receiverOfGiver.get(giverId)!,
  }));
}

// Lost eine Wichtel-Zuordnung aus: jede Person schenkt genau einer anderen
// Person, niemand bekommt sich selbst zugelost, und kein Paar aus
// "exclusions" (in beide Richtungen gelesen) darf sich gegenseitig
// beschenken. Ansatz: Fisher-Yates-Shuffle einer Kopie der Teilnehmer-IDs,
// giver[i] -> shuffled[i]; bei einer Verletzung wird neu gemischt
// (bis zu "maxAttempts" Versuche, Default 200) - das liefert im Normalfall
// gleichverteilte Ergebnisse. Findet das keine Loesung, entscheidet
// findAssignmentExactly. "null" gibt es nur, wenn die Ausschluesse
// nachweislich keine gueltige Zuordnung zulassen (z. B. 3 Personen mit
// einem einzigen Ausschlusspaar, siehe #271) - der Aufrufer entscheidet dann,
// wie er das der Nutzerin meldet.
export function drawAssignments(
  participantIds: string[],
  exclusions: Array<[string, string]>,
  options?: DrawAssignmentsOptions,
): WichtelAssignment[] | null {
  const maxAttempts = options?.maxAttempts ?? 200;
  const excludedPairs = new Set(
    exclusions.map(([idA, idB]) => exclusionKey(idA, idB)),
  );

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const order = shuffled(participantIds);

    const isValid = participantIds.every((giverId, i) => {
      const receiverId = order[i];
      if (giverId === receiverId) return false;
      return !excludedPairs.has(exclusionKey(giverId, receiverId));
    });

    if (isValid) {
      return participantIds.map((giverId, i) => ({
        giverId,
        receiverId: order[i],
      }));
    }
  }

  return findAssignmentExactly(participantIds, excludedPairs);
}
