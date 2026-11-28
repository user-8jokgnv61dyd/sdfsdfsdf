import React from "react";
import { Folder, Still } from "remotion";
import { Classroom } from "./Classroom";
import { Booth1, Booth2, Booth3, Restroom } from "./Restroom";

const size = { width: 1920, height: 1080 } as const;

/** Registers the location stills in Remotion Studio. */
export const LocationStills: React.FC = () => (
  <Folder name="Locations">
    <Still id="Location-Classroom" component={Classroom} {...size} defaultProps={{ registerOnDesk: true, date: "28 ноября" }} />
    <Still id="Location-Restroom" component={Restroom} {...size} defaultProps={{ lamp: 1, booth3Open: false }} />
    <Still id="Location-Booth1" component={Booth1} {...size} defaultProps={{ lamp: 1 }} />
    <Still id="Location-Booth2" component={Booth2} {...size} defaultProps={{ lamp: 1 }} />
    <Still id="Location-Booth3" component={Booth3} {...size} defaultProps={{ lamp: 1, doorOpen: false }} />
  </Folder>
);
