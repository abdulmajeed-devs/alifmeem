// The published Adhan package limits its public exports to the main entry point.
// The annual scan uses these two classes from the same pinned package.
declare module '*adhan/lib/esm/Astronomical.js' {
  const astronomical: typeof import('../../node_modules/adhan/lib/types/Astronomical.js').default;
  export default astronomical;
}

declare module '*adhan/lib/esm/SolarCoordinates.js' {
  const solarCoordinates: typeof import('../../node_modules/adhan/lib/types/SolarCoordinates.js').default;
  export default solarCoordinates;
}
