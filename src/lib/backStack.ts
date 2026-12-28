type BackHandler = () => void;

const stack: { id: symbol; close: BackHandler }[] = [];

export function pushBackHandler(close: BackHandler): () => void {
  const id = Symbol('modal-back');
  stack.push({ id, close });
  return () => {
    const idx = stack.findIndex((entry) => entry.id === id);
    if (idx !== -1) stack.splice(idx, 1);
  };
}

export function consumeTopBackHandler(): boolean {
  const top = stack[stack.length - 1];
  if (!top) return false;
  top.close();
  return true;
}
