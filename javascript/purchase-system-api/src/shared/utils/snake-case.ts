const SNAKE = /^[a-z0-9]+(_[a-z0-9]+)*$/;

/** Every object key in a JSON value that is not snake_case (D4). Used by tests. */
export function nonSnakeCaseKeys(value: unknown, path = ''): string[] {
  if (Array.isArray(value))
    return value.flatMap((v, i) => nonSnakeCaseKeys(v, `${path}[${i}]`));
  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>).flatMap(
      ([k, v]) => [
        ...(SNAKE.test(k) ? [] : [`${path}.${k}`]),
        ...nonSnakeCaseKeys(v, `${path}.${k}`),
      ],
    );
  }
  return [];
}
