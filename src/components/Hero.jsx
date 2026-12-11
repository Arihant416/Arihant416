import { FiArrowDownRight, FiArrowUpRight } from 'react-icons/fi';
import SystemMap from './SystemMap';
import SolarPrint from '../sunset/SolarPrint';
import '../sunset/almanac.css';

export default function Hero() {
  return <section id="top" className="almanac">
    <div className="almanac-inner">
      <div className="almanac-cover">
        <div className="almanac-copy">
          <p className="almanac-role">Senior backend engineer · Perfios</p>
          <h1>Arihant <em>Jain.</em></h1>
          <p className="almanac-claim">I build the platform behind <strong>200+ production APIs.</strong></p>
          <p className="almanac-lede">At Perfios, I build health-aware routing, Redis-backed session handling and deployment tooling for TotalKYC.</p>
          <div className="almanac-links"><a href="#health-aware-routing">Read the routing story <FiArrowDownRight /></a>
            <a href="https://github.com/Arihant416" target="_blank" rel="noreferrer">GitHub <FiArrowUpRight /></a></div>
        </div>
        <SolarPrint />
      </div>
      <dl className="almanac-facts">
        <div><dt>Platform availability</dt><dd>99.9%+</dd></div>
        <div><dt>Daily requests</dt><dd>7M+</dd></div>
        <div><dt>Vendor spend across 12 flagship APIs</dt><dd>−55%</dd></div>
      </dl>
      <SystemMap />
    </div>
  </section>;
}
