// Where Camel rents at Grikos: a yard off the lane behind the shore, between two houses, on its own axes, `u` along the lane eastward and `d` away from it toward the sea.
// The corner of the yard by the lane, the heading of u, its width, depth and level.
export const YARD = {x: -88.04, y: -2057.46, a: Math.atan2(.26, .97), W: 13, D: 9, z: 2.96};
export const at = (u, d) => [YARD.x + u * Math.cos(YARD.a) + d * Math.sin(YARD.a), YARD.y + u * Math.sin(YARD.a) - d * Math.cos(YARD.a)];
// Angle of a front turned to the lane, 0 east.
const OUT = YARD.a + Math.PI / 2;
export const MOKE = [...at(5.9, 5), OUT - .35];
// Turned a little east: the way out passes between the post of the shelter and the two of the sign.
export const SCOOTERS = [[...at(8.75, 6.6), OUT - .2], [...at(9.95, 6.6), OUT - .2]];
export const CLERK = at(2.6, 4.2);
