let mutationTail: Promise<void> = Promise.resolve();
let mutationVersion = 0;

export function getVaultMutationVersion(): number {
  return mutationVersion;
}

export function withVaultMutation<T>(task: () => Promise<T>): Promise<T> {
  const run = mutationTail.then(async () => {
    const result = await task();
    mutationVersion += 1;
    return result;
  });
  mutationTail = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

export function withVaultMutationRollback<T, S>(
  capture: () => S,
  restore: (snapshot: S) => void,
  task: () => Promise<T>
): Promise<T> {
  return withVaultMutation(async () => {
    const snapshot = capture();
    try {
      return await task();
    } catch (error) {
      restore(snapshot);
      throw error;
    }
  });
}

export function withVaultStateLock<T>(task: () => Promise<T>): Promise<T> {
  const run = mutationTail.then(task);
  mutationTail = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}
