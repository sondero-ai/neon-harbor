// Static social anchors for the sidewalk life: eight street benches and the
// chat, smoking and bench spots that gather people around them. Coordinates
// are candidates only; the world builds whatever fits and both the bench
// builder and SocialLife drop anything a collider already owns.
//
// Bench yaw 0 faces +z, yaw Math.PI faces -z, yaw +/-Math.PI/2 faces the side
// streets. A spot's facing is the way its group looks: chat groups ignore it
// (everyone faces the ring centre) and smokers face outward with it.
//
// Every bench sits in the kerb-side strip of its block: 1.45 m in from the
// kerb (block edge +/-20) and 1.15 m off the walker loop line (block edge
// +/-17.4), so the 0.68 m deep bench footprint leaves the loop clear for a
// 0.36 m walker. Its two seats sit 0.95 m in front of the anchor, clear of
// the bench collider and 0.5 m from the kerb.

export const STREET_BENCHES = [
  // Vega Strip, the block south of the start road.
  { x: -68.5, z: 35.45, yaw: Math.PI },
  { x: -39.5, z: 35.45, yaw: Math.PI },
  // Luna Plaza, open ground either side of the fountain.
  { x: 14.5, z: 18.55, yaw: 0 },
  { x: -14.5, z: 18.55, yaw: 0 },
  // The hotel frontage on the north side of the strip.
  { x: 47.5, z: 35.45, yaw: Math.PI },
  // Old Town market row.
  { x: -59.5, z: -197.45, yaw: 0 },
  // The Foundry's west kerb.
  { x: 197.45, z: 0, yaw: -Math.PI / 2 },
  // Motor Row's north kerb.
  { x: 155.5, z: 18.55, yaw: 0 },
];

// Twelve spots: five chat groups, three smoking corners and four bench
// groups. Bench spots point at STREET_BENCHES by index and stand in the seat
// row, 0.95 m in front of the bench centre, so their anchor stays clear of
// the bench collider.
export const SOCIAL_SPOTS = [
  { id: 'vega-west-chat', kind: 'chat', x: -66, z: 18.6, facing: Math.PI, size: 3 },
  { id: 'mall-front-chat', kind: 'chat', x: 46, z: 18.4, facing: Math.PI, size: 3 },
  { id: 'luna-chat', kind: 'chat', x: 8, z: 8, facing: 0, size: 3 },
  { id: 'oldtown-chat', kind: 'chat', x: -54, z: -198.2, facing: 0, size: 3 },
  { id: 'foundry-chat', kind: 'chat', x: 196.8, z: -8, facing: -Math.PI / 2, size: 2 },
  { id: 'vega-west-smoke', kind: 'smoke', x: -71.5, z: 18.5, facing: Math.PI, size: 2 },
  { id: 'mall-front-smoke', kind: 'smoke', x: 65, z: 18.5, facing: Math.PI, size: 2 },
  { id: 'oldtown-smoke', kind: 'smoke', x: -57.5, z: -197.5, facing: 0, size: 2 },
  { id: 'vega-west-bench', kind: 'bench', x: -68.5, z: 34.5, facing: Math.PI, size: 2, benchIndex: 0 },
  { id: 'luna-bench', kind: 'bench', x: 14.5, z: 19.5, facing: 0, size: 2, benchIndex: 2 },
  { id: 'hotel-bench', kind: 'bench', x: 47.5, z: 34.5, facing: Math.PI, size: 2, benchIndex: 4 },
  { id: 'oldtown-bench', kind: 'bench', x: -59.5, z: -196.5, facing: 0, size: 2, benchIndex: 5 },
];
