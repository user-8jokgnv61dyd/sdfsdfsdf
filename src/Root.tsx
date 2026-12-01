import { Composition, Still } from "remotion";
import { CharacterSheet } from "./characters/CharacterSheet";
import { TurnaroundStills } from "./characters/turnaround";
import { Episode } from "./episode/Episode";
import { episode2 } from "./episode/script";
import { calculateEpisodeMetadata, FPS, metadataFor } from "./episode/timeline";
import { Episode2 } from "./episode2/Episode2";
import { LocationStills } from "./locations";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="Episode"
        component={Episode}
        durationInFrames={1}
        fps={FPS}
        width={1080}
        height={1920}
        defaultProps={{ shots: [] }}
        calculateMetadata={calculateEpisodeMetadata}
      />
      <Composition
        id="Episode2"
        component={Episode2}
        durationInFrames={1}
        fps={FPS}
        width={1080}
        height={1920}
        defaultProps={{ shots: [] }}
        calculateMetadata={metadataFor(episode2)}
      />
      <Still
        id="Characters"
        component={CharacterSheet}
        width={1920}
        height={1080}
      />
      <TurnaroundStills />
      <LocationStills />
    </>
  );
};
