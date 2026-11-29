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

// Lost eine Wichtel-Zuordnung aus: jede Person schenkt genau einer anderen
// Person, niemand bekommt sich selbst zugelost, und kein Paar aus
// "exclusions" (in beide Richtungen gelesen) darf sich gegenseitig
// beschenken. Ansatz: Fisher-Yates-Shuffle einer Kopie der Teilnehmer-IDs,
// giver[i] -> shuffled[i]; bei einer Verletzung wird neu gemischt
// (bis zu "maxAttempts" Versuche, Default 200). Sind die Ausschluesse zu
// dicht, um ueberhaupt eine gueltige Zuordnung zuzulassen (z. B. 3 Personen,
// alle drei Paare ausgeschlossen), gibt es nach Erschoepfen der Versuche
// "null" zurueck - der Aufrufer (Task 9) entscheidet dann, wie er das der
// Nutzerin meldet.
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
    const shuffled = [...participantIds];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = secureRandomInt(i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    const isValid = participantIds.every((giverId, i) => {
      const receiverId = shuffled[i];
      if (giverId === receiverId) return false;
      return !excludedPairs.has(exclusionKey(giverId, receiverId));
    });

    if (isValid) {
      return participantIds.map((giverId, i) => ({
        giverId,
        receiverId: shuffled[i],
      }));
    }
  }

  return null;
}
