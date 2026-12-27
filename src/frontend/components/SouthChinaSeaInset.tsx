import islands from "../../../public/maps/south-china-sea.json";

// Fixed inset in geographic coordinates, independent of the main map's pan and zoom.
const shapes = islands.features.map(({ geometry }) =>
  geometry.coordinates
    .flat()
    .map((ring) => "M" + ring.map(([lng, lat]) => `${lng},${-lat}`).join("L") + "Z")
    .join(""),
);

export default function SouthChinaSeaInset() {
  return (
    <svg className="echart-box mini-map" viewBox="107 -26 17 24" role="img" aria-label="南海诸岛">
      {shapes.map((d, index) => (
        <path
          key={index}
          d={d}
          fill="#224569"
          fillRule="evenodd"
          stroke="#679dd4"
          strokeWidth="1.1"
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}
