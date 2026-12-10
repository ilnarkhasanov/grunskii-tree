export const PERSON_WIDTH = 280;
export const PERSON_HEIGHT = 128;
export const FAMILY_SIZE = 12;
export const PERSON_GAP = 64;
export const SIBLING_GAP = 64;
export const FAMILY_BRANCH_GAP = 96;
export const FOREST_GAP = 160;
export const LEVEL_GAP = 160;

type Position = { x: number; y: number };

/** Строит закруглённую линию от родителей к ребёнку через семейную точку */
export function orthogonalPath(
  source: Position,
  target: Position,
  sourceIsFamily: boolean,
) {
  const sourceX = source.x + (sourceIsFamily ? FAMILY_SIZE : PERSON_WIDTH) / 2;
  const sourceY = source.y + (sourceIsFamily ? FAMILY_SIZE : PERSON_HEIGHT);
  const targetX = target.x + (sourceIsFamily ? PERSON_WIDTH : FAMILY_SIZE) / 2;
  const targetY = target.y;
  const middleY = sourceY + (targetY - sourceY) / 2;
  const horizontalDirection = Math.sign(targetX - sourceX);
  const firstVerticalDirection = Math.sign(middleY - sourceY);
  const secondVerticalDirection = Math.sign(targetY - middleY);
  const radius = Math.min(
    16,
    Math.abs(middleY - sourceY) / 2,
    Math.abs(targetX - sourceX) / 2,
    Math.abs(targetY - middleY) / 2,
  );

  if (radius === 0 || horizontalDirection === 0) {
    return `M ${sourceX} ${sourceY} L ${targetX} ${targetY}`;
  }

  return [
    `M ${sourceX} ${sourceY}`,
    `L ${sourceX} ${middleY - firstVerticalDirection * radius}`,
    `Q ${sourceX} ${middleY} ${sourceX + horizontalDirection * radius} ${middleY}`,
    `L ${targetX - horizontalDirection * radius} ${middleY}`,
    `Q ${targetX} ${middleY} ${targetX} ${middleY + secondVerticalDirection * radius}`,
    `L ${targetX} ${targetY}`,
  ].join(" ");
}

/** Рисует горизонтальную линию связи между партнёрами одной семьи. */
export function partnerPath(
  memberIds: string[],
  positions: Map<string, Position>,
  obstacleIds: string[] = [],
) {
  const members = memberIds
    .map((id) => positions.get(id))
    .filter((position): position is Position => Boolean(position))
    .sort((left, right) => left.x - right.x);

  if (members.length < 2) return undefined;

  const left = members[0];
  const right = members[members.length - 1];
  const y = left.y + PERSON_HEIGHT / 2;
  const startX = left.x + PERSON_WIDTH;
  const endX = right.x;
  const obstacles = obstacleIds
    .filter((id) => !memberIds.includes(id))
    .map((id) => positions.get(id))
    .filter(
      (position): position is Position =>
        Boolean(position) &&
        position!.x > startX &&
        position!.x + PERSON_WIDTH < endX &&
        y >= position!.y &&
        y <= position!.y + PERSON_HEIGHT,
    )
    .sort((first, second) => first.x - second.x);

  if (obstacles.length === 0) {
    return `M ${startX} ${y} L ${endX} ${y}`;
  }

  const maskPadding = 4;
  const segments: string[] = [];
  let segmentStart = startX;

  for (const obstacle of obstacles) {
    const segmentEnd = obstacle.x - maskPadding;
    if (segmentEnd > segmentStart) {
      segments.push(`M ${segmentStart} ${y} L ${segmentEnd} ${y}`);
    }
    segmentStart = obstacle.x + PERSON_WIDTH + maskPadding;
  }

  if (segmentStart < endX) {
    segments.push(`M ${segmentStart} ${y} L ${endX} ${y}`);
  }

  return segments.join(" ");
}
