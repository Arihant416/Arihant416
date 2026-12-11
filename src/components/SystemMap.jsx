import { workExperience } from '../data/experience';

// DR lives in experience.js as the outcome with placement 'map'; this is its only render.
const dr = workExperience
  .flatMap((employer) => employer.roles)
  .flatMap((role) => role.outcomes || [])
  .find((outcome) => typeof outcome === 'object' && outcome.placement === 'map');

// The platform, simplified: one active region, one passive region, and the failover
// result in the caption's approved wording (the data's short chip would repeat it). A still
// figure (a plate): the tide is the page's one motion.
export default function SystemMap() {
  return (
    <figure className="plate map" aria-labelledby={dr?.caption ? 'map-caption' : undefined}>
      <p className="map-head">How TotalKYC switches regions</p>

      <div className="map-region">
        <p className="map-region-tag">Mumbai, active</p>
        <div className="map-node"><b>Clients</b></div>
        <div className="map-wire" aria-hidden="true" />
        <div className="map-node"><b>API gateway</b></div>
        <div className="map-wire" aria-hidden="true" />
        <div className="map-node map-node--core"><b>Production APIs</b>built on <code>shared-utilities</code></div>
        <div className="map-split">
          <div>
            <div className="map-wire" aria-hidden="true" />
            <div className="map-node"><b>Routing layer</b>health-aware</div>
          </div>
          <div>
            <div className="map-wire" aria-hidden="true" />
            <div className="map-node"><b>Redis</b>session locks</div>
          </div>
        </div>
      </div>

      <div className="map-region map-region--passive">
        <p className="map-region-tag">Hyderabad, passive</p>
      </div>

      {dr?.caption && (
        <figcaption id="map-caption" className="map-note">{dr.caption}</figcaption>
      )}
    </figure>
  );
}
