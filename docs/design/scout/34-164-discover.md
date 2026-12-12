const assetPathPrefix = "https://www.figma.com/api/mcp/asset/e621763e-34cc-4cd3-9527-9ced83169cc4";
const imgGroup = `${assetPathPrefix}/d955fc7ef2685cfc.svg`;
const imgGroup1 = `${assetPathPrefix}/71fc3ab8e48c1e6e.svg`;
const imgGroup2 = `${assetPathPrefix}/aeba85626f855d3b.svg`;
const imgGroup3 = `${assetPathPrefix}/d4e0547d010deb33.svg`;
const imgGroup4 = `${assetPathPrefix}/96c22304d82e1cec.svg`;
const imgGroup5 = `${assetPathPrefix}/dfb1ef841a2cab32.svg`;
const imgGroup6 = `${assetPathPrefix}/b2084c926c2eb48f.svg`;
const imgGroup7 = `${assetPathPrefix}/9d20a2f837a5096a.svg`;
const imgGroup8 = `${assetPathPrefix}/975d2bb2e30ceb34.svg`;
const imgGroup9 = `${assetPathPrefix}/783c395873634b54.svg`;
const imgGroup10 = `${assetPathPrefix}/bdb55e8e6c8e314f.svg`;
const imgDot = `${assetPathPrefix}/b0a2faefee42ed06.svg`;
const imgGroup11 = `${assetPathPrefix}/cff7fbaeff79a093.svg`;

type SharedProgressBarProps = {
  className?: string;
  tone?: "Accent";
  value?: "80" | "90" | "100";
};

function SharedProgressBar({ className, tone = "Accent", value = "80" }: SharedProgressBarProps) {
  const isAccentAnd100 = tone === "Accent" && value === "100";
  const isAccentAnd90 = tone === "Accent" && value === "90";
  return (
    <div className={className || "bg-[var(--bg\\/surface-2,#22222e)] h-[6px] overflow-clip relative rounded-[3px] w-[200px]"} id={isAccentAnd100 ? "node-11_530" : isAccentAnd90 ? "node-11_528" : "node-11_526"}>
      <div className={`${String.raw`absolute bg-[var(--accent\/default,#d4ff3a)] rounded-[3px] `}${isAccentAnd100 ? "inset-0" : isAccentAnd90 ? "inset-[0_10%_0_0]" : "inset-[0_20%_0_0]"}`} id={isAccentAnd100 ? "node-11_531" : isAccentAnd90 ? "node-11_529" : "node-11_527"} data-name="Fill" />
    </div>
  );
}

function SharedAiTag({ className }: { className?: string }) {
  return (
    <div className={className || "content-stretch flex items-start opacity-85 relative"} data-node-id="33:160" data-name="Shared/AI tag">
      <p className="[word-break:break-word] font-['Inter:Semi_Bold'] font-semibold leading-[1.3] not-italic relative shrink-0 text-[11px] text-[color:var(--purple\/text,#c4b5fd)] whitespace-nowrap" data-node-id="33:161">
        AI
      </p>
    </div>
  );
}

type SharedProspectRowProps = {
  className?: string;
  growth?: string;
  initials?: string;
  meta?: string;
  name?: string;
  rank?: string;
  score?: string;
  size?: "Desktop";
  state?: "Default" | "Selected";
  why?: string;
};

function SharedProspectRow({ className, growth = "+64%", initials = "LD", meta = "Indie electronic · Chișinău", name = "Lumen Drift", rank = "1", score = "92", size = "Desktop", state = "Default", why = "Sound used in 41K TikToks, 4 releases in 6 months" }: SharedProspectRowProps) {
  const isDesktopAndSelected = size === "Desktop" && state === "Selected";
  return (
    <div className={className || `border border-solid content-stretch flex gap-[14px] items-center px-[14px] py-[10px] relative rounded-[12px] w-[860px] ${isDesktopAndSelected ? String.raw`bg-[var(--accent\/soft,#2a2f14)] border-[var(--accent\/default,#d4ff3a)]` : String.raw`bg-[var(--bg\/surface,#15151d)] border-[var(--border\/default,#2c2c38)]`}`} id={isDesktopAndSelected ? "node-33_182" : "node-33_162"}>
      <p className="[word-break:break-word] font-['Inter:Medium'] font-medium leading-[1.35] not-italic relative shrink-0 text-[12px] text-[color:var(--text\/subtle,#8e8e9c)] w-[16px]" data-node-id="33:163">
        {rank}
      </p>
      <div className="bg-[var(--purple\/surface,#1a1430)] content-stretch flex items-center justify-center overflow-clip relative rounded-[18px] shrink-0 size-[36px]" id={isDesktopAndSelected ? "node-33_184" : "node-33_164"} data-name="Avatar">
        <p className="[word-break:break-word] font-['Inter:Medium'] font-medium leading-[1.35] not-italic relative shrink-0 text-[12px] text-[color:var(--purple\/text,#c4b5fd)] whitespace-nowrap" data-node-id="33:165">
          {initials}
        </p>
      </div>
      <div className="[word-break:break-word] content-stretch flex flex-col gap-[2px] items-start not-italic overflow-clip relative shrink-0 w-[220px]" id={isDesktopAndSelected ? "node-33_186" : "node-33_166"} data-name="Info">
        <p className="font-['Inter:Semi_Bold'] font-semibold leading-[1.4] relative shrink-0 text-[13px] text-[color:var(--text\/primary,#f4f4f6)] w-full" data-node-id="33:167">
          {name}
        </p>
        <p className="font-['Inter:Medium'] font-medium leading-[1.3] relative shrink-0 text-[11px] text-[color:var(--text\/muted,#a1a1ae)] w-full" data-node-id="33:168">
          {meta}
        </p>
      </div>
      <div className="content-stretch flex flex-[1_0_0] flex-col items-start min-w-px overflow-clip relative" id={isDesktopAndSelected ? "node-33_189" : "node-33_169"} data-name="Why">
        <div className="content-stretch flex gap-[6px] items-start overflow-clip relative shrink-0 w-full" id={isDesktopAndSelected ? "node-33_190" : "node-33_170"} data-name="Why row">
          <SharedAiTag className="content-stretch flex items-start opacity-85 relative shrink-0" />
          <p className="[word-break:break-word] flex-[1_0_0] font-['Inter:Medium'] font-medium leading-[1.35] min-w-px not-italic relative text-[12px] text-[color:var(--text\/primary,#f4f4f6)]" data-node-id="33:173">
            {why}
          </p>
        </div>
      </div>
      <div className="[word-break:break-word] content-stretch flex flex-col gap-px items-end not-italic overflow-clip relative shrink-0 whitespace-nowrap" id={isDesktopAndSelected ? "node-33_194" : "node-33_174"} data-name="Growth">
        <p className="font-['Inter:Semi_Bold'] font-semibold leading-[1.4] relative shrink-0 text-[13px] text-[color:var(--status\/good,#4ade80)]" data-node-id="33:175">
          {growth}
        </p>
        <p className="font-['Inter:Medium'] font-medium leading-[1.3] relative shrink-0 text-[11px] text-[color:var(--text\/subtle,#8e8e9c)]" id={isDesktopAndSelected ? "node-33_196" : "node-33_176"}>
          followers, 30 d
        </p>
      </div>
      <div className="bg-[var(--accent\/soft,#2a2f14)] border border-[var(--accent\/default,#d4ff3a)] border-solid content-stretch flex h-[28px] items-center justify-center overflow-clip relative rounded-[8px] shrink-0 w-[40px]" id={isDesktopAndSelected ? "node-33_197" : "node-33_177"} data-name="Score">
        <p className="[word-break:break-word] font-['Inter:Semi_Bold'] font-semibold leading-[1.4] not-italic relative shrink-0 text-[13px] text-[color:var(--accent\/default,#d4ff3a)] whitespace-nowrap" data-node-id="33:178">
          {score}
        </p>
      </div>
      <div className="overflow-clip relative shrink-0 size-[18px]" id={isDesktopAndSelected ? "node-33_199" : "node-33_179"} data-name="icon/star">
        <div className="absolute inset-[12.5%_12.5%_15.42%_12.5%]" id={isDesktopAndSelected ? "node-33_200" : "node-33_180"} data-name="Group">
          <div className="absolute inset-[-7.71%_-7.41%]">
            <img alt="" className="block max-w-none size-full" src={isDesktopAndSelected ? imgGroup1 : imgGroup} />
          </div>
        </div>
      </div>
    </div>
  );
}

type SharedFilterButtonProps = {
  className?: string;
  count?: string;
};

function SharedFilterButton({ className, count = "3" }: SharedFilterButtonProps) {
  return (
    <div className={className || "bg-[var(--bg\\/surface,#15151d)] border border-[var(--border\\/strong,#3a3a48)] border-solid content-stretch flex gap-[8px] h-[36px] items-center px-[12px] relative rounded-[10px]"} data-node-id="11:982" data-name="Shared/Filter button">
      <div className="overflow-clip relative shrink-0 size-[16px]" data-node-id="11:983" data-name="icon/filter">
        <div className="absolute inset-[20.83%_16.67%]" data-node-id="11:984" data-name="Group">
          <div className="absolute inset-[-10.71%_-9.38%]">
            <img alt="" className="block max-w-none size-full" src={imgGroup2} />
          </div>
        </div>
      </div>
      <p className="[word-break:break-word] font-['Inter:Semi_Bold'] font-semibold leading-[1.4] not-italic relative shrink-0 text-[13px] text-[color:var(--text\/primary,#f4f4f6)] whitespace-nowrap" data-node-id="11:986">
        Filters
      </p>
      <div className="bg-[var(--accent\/default,#d4ff3a)] content-stretch flex items-center justify-center overflow-clip relative rounded-[10px] shrink-0 size-[20px]" data-node-id="11:987" data-name="Count">
        <p className="[word-break:break-word] font-['Inter:Medium'] font-medium leading-[1.3] not-italic relative shrink-0 text-[11px] text-[color:var(--text\/on-accent,#0b0b10)] whitespace-nowrap" data-node-id="11:988">
          {count}
        </p>
      </div>
    </div>
  );
}

export default function DiscoverRankedShortlist() {
  return (
    <div className="bg-[var(--bg\/base,#0b0b10)] content-stretch flex items-start relative size-full" data-node-id="34:164" data-name="Discover · ranked shortlist">
      <div className="bg-[var(--bg\/nav,#0e0e14)] border-[var(--border\/default,#2c2c38)] border-r border-solid content-stretch flex flex-col gap-[2px] h-full items-start overflow-clip pb-[20px] pt-[24px] px-[14px] relative shrink-0 w-[232px]" data-node-id="34:165" data-name="Sidebar">
        <div className="[word-break:break-word] content-stretch flex flex-col gap-[2px] items-start overflow-clip pb-[22px] px-[10px] relative shrink-0 w-full" data-node-id="34:166" data-name="Brand">
          <p className="font-['Inter:Semi_Bold'] font-semibold leading-[1.3] not-italic relative shrink-0 text-[11px] text-[color:var(--accent\/default,#d4ff3a)] tracking-[0.88px] uppercase w-full" data-node-id="34:167">
            ARCADIA SOUND
          </p>
          <p className="font-['Space_Grotesk:Medium'] font-medium leading-[1.25] relative shrink-0 text-[17px] text-[color:var(--text\/primary,#f4f4f6)] w-full" data-node-id="34:168">
            Talent scout
          </p>
        </div>
        <div className="bg-[var(--bg\/base,#0b0b10)] content-stretch flex gap-[12px] items-center overflow-clip px-[10px] py-[9px] relative rounded-[8px] shrink-0 w-full" data-node-id="34:169" data-name="Nav Discover">
          <div className="overflow-clip relative shrink-0 size-[18px]" data-node-id="34:170" data-name="icon/compass">
            <div className="absolute inset-[12.5%]" data-node-id="34:171" data-name="Group">
              <div className="absolute inset-[-7.41%]">
                <img alt="" className="block max-w-none size-full" src={imgGroup3} />
              </div>
            </div>
          </div>
          <p className="[word-break:break-word] flex-[1_0_0] font-['Inter:Semi_Bold'] font-semibold leading-[1.4] min-w-px not-italic relative text-[13px] text-[color:var(--text\/primary,#f4f4f6)]" data-node-id="34:174">
            Discover
          </p>
        </div>
        <div className="content-stretch flex gap-[12px] items-center overflow-clip px-[10px] py-[9px] relative rounded-[8px] shrink-0 w-full" data-node-id="34:175" data-name="Nav Watchlist">
          <div className="overflow-clip relative shrink-0 size-[18px]" data-node-id="34:176" data-name="icon/eye">
            <div className="absolute inset-[20.83%_8.33%]" data-node-id="34:177" data-name="Group">
              <div className="absolute inset-[-9.52%_-6.67%]">
                <img alt="" className="block max-w-none size-full" src={imgGroup4} />
              </div>
            </div>
          </div>
          <p className="[word-break:break-word] flex-[1_0_0] font-['Inter:Semi_Bold'] font-semibold leading-[1.4] min-w-px not-italic relative text-[13px] text-[color:var(--text\/muted,#a1a1ae)]" data-node-id="34:180">
            Watchlist
          </p>
          <div className="bg-[var(--status\/danger-soft,#2e1416)] content-stretch flex items-start overflow-clip px-[6px] py-px relative rounded-[9px] shrink-0" data-node-id="34:181" data-name="Badge">
            <p className="[word-break:break-word] font-['Inter:Medium'] font-medium leading-[1.3] not-italic relative shrink-0 text-[11px] text-[color:var(--status\/danger,#ff6b6b)] whitespace-nowrap" data-node-id="34:182">
              1
            </p>
          </div>
        </div>
        <div className="content-stretch flex gap-[12px] items-center overflow-clip px-[10px] py-[9px] relative rounded-[8px] shrink-0 w-full" data-node-id="34:183" data-name="Nav Compare">
          <div className="overflow-clip relative shrink-0 size-[18px]" data-node-id="34:184" data-name="icon/columns">
            <div className="absolute inset-[16.67%_12.5%]" data-node-id="34:185" data-name="Group">
              <div className="absolute inset-[-8.33%_-7.41%]">
                <img alt="" className="block max-w-none size-full" src={imgGroup5} />
              </div>
            </div>
          </div>
          <p className="[word-break:break-word] flex-[1_0_0] font-['Inter:Semi_Bold'] font-semibold leading-[1.4] min-w-px not-italic relative text-[13px] text-[color:var(--text\/muted,#a1a1ae)]" data-node-id="34:188">
            Compare
          </p>
        </div>
        <div className="content-stretch flex gap-[12px] items-center overflow-clip px-[10px] py-[9px] relative rounded-[8px] shrink-0 w-full" data-node-id="34:189" data-name="Nav Pipeline">
          <div className="overflow-clip relative shrink-0 size-[18px]" data-node-id="34:190" data-name="icon/kanban">
            <div className="absolute bottom-1/4 left-[12.5%] right-[12.5%] top-[16.67%]" data-node-id="34:191" data-name="Group">
              <div className="absolute inset-[-9.52%_-7.41%]">
                <img alt="" className="block max-w-none size-full" src={imgGroup6} />
              </div>
            </div>
          </div>
          <p className="[word-break:break-word] flex-[1_0_0] font-['Inter:Semi_Bold'] font-semibold leading-[1.4] min-w-px not-italic relative text-[13px] text-[color:var(--text\/muted,#a1a1ae)]" data-node-id="34:195">
            Pipeline
          </p>
        </div>
        <div className="content-stretch flex gap-[12px] items-center overflow-clip px-[10px] py-[9px] relative rounded-[8px] shrink-0 w-full" data-node-id="34:196" data-name="Nav Signed">
          <div className="overflow-clip relative shrink-0 size-[18px]" data-node-id="34:197" data-name="icon/check">
            <div className="absolute inset-[29.17%_20.83%]" data-node-id="34:198" data-name="Group">
              <div className="absolute inset-[-13.33%_-9.52%]">
                <img alt="" className="block max-w-none size-full" src={imgGroup7} />
              </div>
            </div>
          </div>
          <p className="[word-break:break-word] flex-[1_0_0] font-['Inter:Semi_Bold'] font-semibold leading-[1.4] min-w-px not-italic relative text-[13px] text-[color:var(--text\/muted,#a1a1ae)]" data-node-id="34:200">
            Signed
          </p>
        </div>
        <div className="flex-[1_0_0] min-h-px relative w-full" data-node-id="34:201" data-name="Spacer" />
        <div className="content-stretch flex gap-[10px] items-center overflow-clip px-[6px] relative shrink-0 w-full" data-node-id="34:202" data-name="User">
          <div className="bg-[var(--bg\/surface-2,#22222e)] content-stretch flex items-center justify-center overflow-clip relative rounded-[15px] shrink-0 size-[30px]" data-node-id="34:203" data-name="Avatar">
            <p className="[word-break:break-word] font-['Inter:Medium'] font-medium leading-[1.3] not-italic relative shrink-0 text-[11px] text-[color:var(--text\/primary,#f4f4f6)] whitespace-nowrap" data-node-id="34:204">
              RT
            </p>
          </div>
          <div className="[word-break:break-word] content-stretch flex flex-[1_0_0] flex-col font-['Inter:Medium'] font-medium items-start min-w-px not-italic overflow-clip relative" data-node-id="34:205" data-name="T">
            <p className="leading-[1.35] relative shrink-0 text-[12px] text-[color:var(--text\/primary,#f4f4f6)] w-full" data-node-id="34:206">
              Radu T.
            </p>
            <p className="leading-[1.3] relative shrink-0 text-[11px] text-[color:var(--text\/muted,#a1a1ae)] w-full" data-node-id="34:207">{`A&R scout`}</p>
          </div>
          <div className="overflow-clip relative shrink-0 size-[16px]" data-node-id="34:208" data-name="icon/logout">
            <div className="absolute inset-[16.67%_16.67%_16.67%_20.83%]" data-node-id="34:209" data-name="Group">
              <div className="absolute inset-[-9.37%_-10%]">
                <img alt="" className="block max-w-none size-full" src={imgGroup8} />
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="content-stretch flex flex-[1_0_0] flex-col gap-[16px] h-full items-start min-w-px overflow-clip p-[28px] relative" data-node-id="34:211" data-name="Main">
        <div className="content-stretch flex gap-[16px] items-start overflow-clip relative shrink-0 w-full" data-node-id="34:212" data-name="Page header">
          <div className="[word-break:break-word] content-stretch flex flex-[1_0_0] flex-col gap-[4px] items-start min-w-px overflow-clip relative" data-node-id="34:213" data-name="Titles">
            <p className="font-['Space_Grotesk:Bold'] font-bold leading-[1.1] relative shrink-0 text-[30px] text-[color:var(--text\/primary,#f4f4f6)] w-full" data-node-id="34:214">
              Discover
            </p>
            <div className="content-stretch flex gap-[8px] items-center not-italic overflow-clip relative shrink-0 w-full whitespace-nowrap" data-node-id="34:215" data-name="Sub">
              <p className="font-['Inter:Regular'] font-normal leading-[1.45] relative shrink-0 text-[13px] text-[color:var(--text\/muted,#a1a1ae)]" data-node-id="34:216">
                Unsigned artists ranked by momentum · updated daily 06:00
              </p>
              <p className="font-['Inter:Medium'] font-medium leading-[1.35] relative shrink-0 text-[12px] text-[color:var(--text\/subtle,#8e8e9c)]" data-node-id="34:217">
                · Demo data
              </p>
            </div>
          </div>
          <div className="bg-[var(--bg\/surface,#15151d)] border border-[var(--border\/default,#2c2c38)] border-solid content-stretch flex gap-[8px] h-[44px] items-center overflow-clip px-[12px] relative rounded-[10px] shrink-0 w-[260px]" data-node-id="34:218" data-name="Search">
            <div className="overflow-clip relative shrink-0 size-[16px]" data-node-id="34:219" data-name="icon/search">
              <div className="absolute inset-[16.67%_12.5%_12.5%_16.67%]" data-node-id="34:220" data-name="Group">
                <div className="absolute inset-[-8.82%]">
                  <img alt="" className="block max-w-none size-full" src={imgGroup9} />
                </div>
              </div>
            </div>
            <p className="[word-break:break-word] font-['Inter:Regular'] font-normal leading-[1.45] not-italic relative shrink-0 text-[13px] text-[color:var(--text\/subtle,#8e8e9c)] whitespace-nowrap" data-node-id="34:223">
              Search artists, sounds…
            </p>
          </div>
        </div>
        <div className="content-stretch flex gap-[10px] items-center overflow-clip relative shrink-0 w-full" data-node-id="34:224" data-name="Filter bar">
          <SharedFilterButton className="bg-[var(--bg\/surface,#15151d)] border border-[var(--border\/strong,#3a3a48)] border-solid content-stretch flex gap-[8px] h-[36px] items-center px-[12px] relative rounded-[10px] shrink-0" count="2" />
          <div className="bg-[var(--accent\/soft,#2a2f14)] border border-[var(--accent\/default,#d4ff3a)] border-solid content-stretch flex items-center overflow-clip px-[10px] py-[5px] relative rounded-[8px] shrink-0" data-node-id="34:232" data-name="Chip Last 30 days">
            <p className="[word-break:break-word] font-['Inter:Medium'] font-medium leading-[1.35] not-italic relative shrink-0 text-[12px] text-[color:var(--accent\/default,#d4ff3a)] whitespace-nowrap" data-node-id="34:233">
              Last 30 days
            </p>
          </div>
          <div className="bg-[var(--accent\/soft,#2a2f14)] border border-[var(--accent\/default,#d4ff3a)] border-solid content-stretch flex items-center overflow-clip px-[10px] py-[5px] relative rounded-[8px] shrink-0" data-node-id="34:234" data-name="Chip RO · MD · diaspora">
            <p className="[word-break:break-word] font-['Inter:Medium'] font-medium leading-[1.35] not-italic relative shrink-0 text-[12px] text-[color:var(--accent\/default,#d4ff3a)] whitespace-nowrap" data-node-id="34:235">
              RO · MD · diaspora
            </p>
          </div>
          <div className="border border-[var(--border\/strong,#3a3a48)] border-solid content-stretch flex items-center overflow-clip px-[10px] py-[5px] relative rounded-[8px] shrink-0" data-node-id="34:236" data-name="Chip All genres">
            <p className="[word-break:break-word] font-['Inter:Medium'] font-medium leading-[1.35] not-italic relative shrink-0 text-[12px] text-[color:var(--text\/muted,#a1a1ae)] whitespace-nowrap" data-node-id="34:237">
              All genres
            </p>
          </div>
          <div className="border border-[var(--border\/strong,#3a3a48)] border-solid content-stretch flex gap-[6px] items-center overflow-clip px-[10px] py-[5px] relative rounded-[8px] shrink-0" data-node-id="34:238" data-name="Chip Unsigned only">
            <p className="[word-break:break-word] font-['Inter:Medium'] font-medium leading-[1.35] not-italic relative shrink-0 text-[12px] text-[color:var(--text\/muted,#a1a1ae)] whitespace-nowrap" data-node-id="34:239">
              Unsigned only
            </p>
            <div className="overflow-clip relative shrink-0 size-[12px]" data-node-id="34:240" data-name="icon/info">
              <div className="absolute inset-[12.5%]" data-node-id="34:241" data-name="Group">
                <div className="absolute inset-[-11.11%]">
                  <img alt="" className="block max-w-none size-full" src={imgGroup10} />
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="[word-break:break-word] content-stretch flex gap-[12px] items-start overflow-clip relative shrink-0 w-full" data-node-id="34:244" data-name="KPIs">
          <div className="bg-[var(--bg\/surface,#15151d)] border border-[var(--border\/default,#2c2c38)] border-solid content-stretch flex flex-[1_0_0] flex-col gap-[6px] items-start min-w-px p-[16px] relative rounded-[16px]" data-node-id="34:245" data-name="Shared/KPI tile">
            <p className="font-['Inter:Medium'] font-medium leading-[1.35] not-italic relative shrink-0 text-[12px] text-[color:var(--text\/muted,#a1a1ae)] w-full" data-node-id="I34:245;2:6">
              Artists tracked
            </p>
            <p className="font-['Space_Grotesk:Bold'] font-bold leading-[1.1] relative shrink-0 text-[24px] text-[color:var(--text\/primary,#f4f4f6)] w-full" data-node-id="I34:245;2:7">
              1,284
            </p>
            <p className="font-['Inter:Medium'] font-medium leading-[1.35] not-italic relative shrink-0 text-[12px] text-[color:var(--status\/good,#4ade80)] w-full" data-node-id="I34:245;2:8">
              +38 new this week
            </p>
          </div>
          <div className="bg-[var(--bg\/surface,#15151d)] border border-[var(--border\/default,#2c2c38)] border-solid content-stretch flex flex-[1_0_0] flex-col gap-[6px] items-start min-w-px p-[16px] relative rounded-[16px]" data-node-id="34:249" data-name="Shared/KPI tile">
            <p className="font-['Inter:Medium'] font-medium leading-[1.35] not-italic relative shrink-0 text-[12px] text-[color:var(--text\/muted,#a1a1ae)] w-full" data-node-id="I34:249;2:6">
              Breaking out
            </p>
            <p className="font-['Space_Grotesk:Bold'] font-bold leading-[1.1] relative shrink-0 text-[24px] text-[color:var(--text\/primary,#f4f4f6)] w-full" data-node-id="I34:249;2:7">
              9
            </p>
            <p className="font-['Inter:Medium'] font-medium leading-[1.35] not-italic relative shrink-0 text-[12px] text-[color:var(--status\/good,#4ade80)] w-full" data-node-id="I34:249;2:8">
              score above 80
            </p>
          </div>
          <div className="bg-[var(--bg\/surface,#15151d)] border border-[var(--border\/default,#2c2c38)] border-solid content-stretch flex flex-[1_0_0] flex-col gap-[6px] items-start min-w-px p-[16px] relative rounded-[16px]" data-node-id="34:253" data-name="Shared/KPI tile">
            <p className="font-['Inter:Medium'] font-medium leading-[1.35] not-italic relative shrink-0 text-[12px] text-[color:var(--text\/muted,#a1a1ae)] w-full" data-node-id="I34:253;2:6">
              On your watchlist
            </p>
            <p className="font-['Space_Grotesk:Bold'] font-bold leading-[1.1] relative shrink-0 text-[24px] text-[color:var(--text\/primary,#f4f4f6)] w-full" data-node-id="I34:253;2:7">
              6
            </p>
            <p className="font-['Inter:Medium'] font-medium leading-[1.35] not-italic relative shrink-0 text-[12px] text-[color:var(--status\/good,#4ade80)] w-full" data-node-id="I34:253;2:8">
              1 spiked today
            </p>
          </div>
          <div className="bg-[var(--bg\/surface,#15151d)] border border-[var(--border\/default,#2c2c38)] border-solid content-stretch flex flex-[1_0_0] flex-col gap-[6px] items-start min-w-px p-[16px] relative rounded-[16px]" data-node-id="34:257" data-name="Shared/KPI tile">
            <p className="font-['Inter:Medium'] font-medium leading-[1.35] not-italic relative shrink-0 text-[12px] text-[color:var(--text\/muted,#a1a1ae)] w-full" data-node-id="I34:257;2:14">
              In pipeline
            </p>
            <p className="font-['Space_Grotesk:Bold'] font-bold leading-[1.1] relative shrink-0 text-[24px] text-[color:var(--text\/primary,#f4f4f6)] w-full" data-node-id="I34:257;2:15">
              4
            </p>
            <p className="font-['Inter:Medium'] font-medium leading-[1.35] not-italic relative shrink-0 text-[12px] text-[color:var(--text\/muted,#a1a1ae)] w-full" data-node-id="I34:257;2:16">
              1 negotiating
            </p>
          </div>
        </div>
        <div className="content-stretch flex flex-[1_0_0] gap-[16px] items-start min-h-px overflow-clip relative w-full" data-node-id="34:261" data-name="Columns">
          <div className="content-stretch flex flex-[1_0_0] flex-col gap-[8px] items-start min-w-px overflow-clip relative" data-node-id="34:262" data-name="Shortlist">
            <div className="[word-break:break-word] content-stretch flex font-medium gap-[8px] items-center overflow-clip relative shrink-0 w-full" data-node-id="34:263" data-name="List head">
              <p className="flex-[1_0_0] font-['Space_Grotesk:Medium'] leading-[1.25] min-w-px relative text-[17px] text-[color:var(--text\/primary,#f4f4f6)]" data-node-id="34:264">
                Ranked shortlist
              </p>
              <p className="font-['Inter:Medium'] leading-[1.35] not-italic relative shrink-0 text-[12px] text-[color:var(--text\/muted,#a1a1ae)] whitespace-nowrap" data-node-id="34:265">
                Sort: score ▾
              </p>
            </div>
            <SharedProspectRow className="bg-[var(--accent\/soft,#2a2f14)] border border-[var(--accent\/default,#d4ff3a)] border-solid content-stretch flex gap-[14px] items-center px-[14px] py-[10px] relative rounded-[12px] shrink-0 w-full" state="Selected" />
            <SharedProspectRow className="bg-[var(--bg\/surface,#15151d)] border border-[var(--border\/default,#2c2c38)] border-solid content-stretch flex gap-[14px] items-center px-[14px] py-[10px] relative rounded-[12px] shrink-0 w-full" growth="+38%" initials="IS" meta="Pop · Iași" name="Ilinca Sava" rank="2" score="88" why="YouTube subscribers up 38%; comments ask for a tour" />
            <SharedProspectRow className="bg-[var(--bg\/surface,#15151d)] border border-[var(--border\/default,#2c2c38)] border-solid content-stretch flex gap-[14px] items-center px-[14px] py-[10px] relative rounded-[12px] shrink-0 w-full" growth="+29%" initials="NV" meta="Hip-hop · București" name="NORVA" rank="3" score="84" why="Growing on Spotify, YouTube and TikTok at once" />
            <SharedProspectRow className="bg-[var(--bg\/surface,#15151d)] border border-[var(--border\/default,#2c2c38)] border-solid content-stretch flex gap-[14px] items-center px-[14px] py-[10px] relative rounded-[12px] shrink-0 w-full" growth="+51%" initials="MS" meta="R&B · London (RO diaspora)" name="Mavi Seren" rank="4" score="79" why="Fills the R&B gap on the roster; diaspora audience" />
            <SharedProspectRow className="bg-[var(--bg\/surface,#15151d)] border border-[var(--border\/default,#2c2c38)] border-solid content-stretch flex gap-[14px] items-center px-[14px] py-[10px] relative rounded-[12px] shrink-0 w-full" growth="+22%" initials="PB" meta="Alt rock · Timișoara" name="Petrol Bloom" rank="5" score="74" why="Highest engagement tracked: 9.1% likes per view" />
            <SharedProspectRow className="bg-[var(--bg\/surface,#15151d)] border border-[var(--border\/default,#2c2c38)] border-solid content-stretch flex gap-[14px] items-center px-[14px] py-[10px] relative rounded-[12px] shrink-0 w-full" growth="+17%" initials="TV" meta="Folk · Cluj-Napoca" name="Tudor Vâlcu" rank="6" score="71" why="A release every 5 weeks; small but loyal audience" />
            <SharedProspectRow className="bg-[var(--bg\/surface,#15151d)] border border-[var(--border\/default,#2c2c38)] border-solid content-stretch flex gap-[14px] items-center px-[14px] py-[10px] relative rounded-[12px] shrink-0 w-full" growth="+12%" initials="AR" meta="Electropop · Chișinău" name="Ada Rusu" rank="7" score="68" why="First single picked up by 3 editorial playlists" />
          </div>
          <div className="content-stretch flex flex-col gap-[12px] items-start overflow-clip relative shrink-0 w-[360px]" data-node-id="34:406" data-name="Preview">
            <div className="bg-[var(--bg\/surface,#15151d)] border border-[var(--border\/default,#2c2c38)] border-solid content-stretch flex flex-col gap-[12px] items-start overflow-clip p-[16px] relative rounded-[12px] shrink-0 w-full" data-node-id="34:407" data-name="Preview head">
              <div className="content-stretch flex gap-[12px] items-center overflow-clip relative shrink-0 w-full" data-node-id="34:408" data-name="Head">
                <div className="bg-[var(--purple\/surface,#1a1430)] content-stretch flex items-center justify-center overflow-clip relative rounded-[22px] shrink-0 size-[44px]" data-node-id="34:409" data-name="Avatar">
                  <p className="[word-break:break-word] font-['Space_Grotesk:Medium'] font-medium leading-[1.25] relative shrink-0 text-[17px] text-[color:var(--purple\/text,#c4b5fd)] whitespace-nowrap" data-node-id="34:410">
                    LD
                  </p>
                </div>
                <div className="[word-break:break-word] content-stretch flex flex-[1_0_0] flex-col gap-[2px] items-start min-w-px overflow-clip relative" data-node-id="34:411" data-name="T">
                  <p className="font-['Space_Grotesk:Bold'] font-bold leading-[1.2] relative shrink-0 text-[20px] text-[color:var(--text\/primary,#f4f4f6)] w-full" data-node-id="34:412">
                    Lumen Drift
                  </p>
                  <p className="font-['Inter:Medium'] font-medium leading-[1.35] not-italic relative shrink-0 text-[12px] text-[color:var(--text\/muted,#a1a1ae)] w-full" data-node-id="34:413">
                    Indie electronic · Chișinău
                  </p>
                </div>
                <div className="bg-[var(--accent\/soft,#2a2f14)] border border-[var(--accent\/default,#d4ff3a)] border-solid content-stretch flex items-center justify-center overflow-clip px-[12px] py-[6px] relative rounded-[8px] shrink-0" data-node-id="34:414" data-name="Score">
                  <p className="[word-break:break-word] font-['Space_Grotesk:Bold'] font-bold leading-[1.2] relative shrink-0 text-[20px] text-[color:var(--accent\/default,#d4ff3a)] whitespace-nowrap" data-node-id="34:415">
                    92
                  </p>
                </div>
              </div>
              <div className="content-stretch flex gap-[8px] items-center overflow-clip relative shrink-0 w-full" data-node-id="34:416" data-name="Why head">
                <p className="[word-break:break-word] flex-[1_0_0] font-['Inter:Semi_Bold'] font-semibold leading-[1.4] min-w-px not-italic relative text-[13px] text-[color:var(--text\/primary,#f4f4f6)]" data-node-id="34:417">
                  Why this one, why now
                </p>
                <SharedAiTag className="content-stretch flex items-start opacity-85 relative shrink-0" />
              </div>
              <div className="content-stretch flex gap-[8px] items-start overflow-clip relative shrink-0 w-full" data-node-id="34:420" data-name="Point">
                <div className="h-[11px] relative shrink-0 w-[4px]" data-node-id="34:422" data-name="dot">
                  <img alt="" className="absolute block inset-0 max-w-none size-full" src={imgDot} />
                </div>
                <p className="[word-break:break-word] flex-[1_0_0] font-['Inter:Medium'] font-medium leading-[1.35] min-w-px not-italic relative text-[12px] text-[color:var(--text\/primary,#f4f4f6)]" data-node-id="34:423">{`"Neon Prut" sped-up is used in 41K TikToks, up 310% in 30 days.`}</p>
              </div>
              <div className="content-stretch flex gap-[8px] items-start overflow-clip relative shrink-0 w-full" data-node-id="34:424" data-name="Point">
                <div className="h-[11px] relative shrink-0 w-[4px]" data-node-id="34:426" data-name="dot">
                  <img alt="" className="absolute block inset-0 max-w-none size-full" src={imgDot} />
                </div>
                <p className="[word-break:break-word] flex-[1_0_0] font-['Inter:Medium'] font-medium leading-[1.35] min-w-px not-italic relative text-[12px] text-[color:var(--text\/primary,#f4f4f6)]" data-node-id="34:427">
                  Spotify followers +64% in 30 days, faster than 97% of tracked artists.
                </p>
              </div>
              <div className="content-stretch flex gap-[8px] items-start overflow-clip relative shrink-0 w-full" data-node-id="34:428" data-name="Point">
                <div className="h-[11px] relative shrink-0 w-[4px]" data-node-id="34:430" data-name="dot">
                  <img alt="" className="absolute block inset-0 max-w-none size-full" src={imgDot} />
                </div>
                <p className="[word-break:break-word] flex-[1_0_0] font-['Inter:Medium'] font-medium leading-[1.35] min-w-px not-italic relative text-[12px] text-[color:var(--text\/primary,#f4f4f6)]" data-node-id="34:431">
                  No indie electronic act on the roster yet.
                </p>
              </div>
              <div className="content-stretch flex gap-[8px] items-center overflow-clip relative shrink-0 w-full" data-node-id="34:432" data-name="Buttons">
                <div className="bg-[var(--accent\/default,#d4ff3a)] content-stretch flex items-center overflow-clip px-[16px] py-[9px] relative rounded-[10px] shrink-0" data-node-id="34:433" data-name="Button Open profile">
                  <p className="[word-break:break-word] font-['Inter:Bold'] font-bold leading-[1.2] not-italic relative shrink-0 text-[14px] text-[color:var(--text\/on-accent,#0b0b10)] whitespace-nowrap" data-node-id="34:434">
                    Open profile
                  </p>
                </div>
                <div className="border border-[var(--border\/strong,#3a3a48)] border-solid content-stretch flex gap-[8px] items-center overflow-clip px-[16px] py-[9px] relative rounded-[10px] shrink-0" data-node-id="34:435" data-name="Button Watch">
                  <div className="overflow-clip relative shrink-0 size-[16px]" data-node-id="34:436" data-name="icon/star">
                    <div className="absolute inset-[12.5%_12.5%_15.42%_12.5%]" data-node-id="34:437" data-name="Group">
                      <div className="absolute inset-[-8.67%_-8.33%]">
                        <img alt="" className="block max-w-none size-full" src={imgGroup11} />
                      </div>
                    </div>
                  </div>
                  <p className="[word-break:break-word] font-['Inter:Bold'] font-bold leading-[1.2] not-italic relative shrink-0 text-[14px] text-[color:var(--text\/primary,#f4f4f6)] whitespace-nowrap" data-node-id="34:439">
                    Watch
                  </p>
                </div>
              </div>
            </div>
            <div className="bg-[var(--bg\/surface,#15151d)] border border-[var(--border\/default,#2c2c38)] border-solid content-stretch flex flex-col gap-[10px] items-start overflow-clip p-[16px] relative rounded-[12px] shrink-0 w-full" data-node-id="34:440" data-name="Score breakdown">
              <p className="[word-break:break-word] font-['Inter:Semi_Bold'] font-semibold leading-[1.3] not-italic relative shrink-0 text-[11px] text-[color:var(--text\/muted,#a1a1ae)] tracking-[0.88px] uppercase w-full" data-node-id="34:441">
                SCORE BREAKDOWN
              </p>
              <div className="content-stretch flex flex-col gap-[5px] items-start overflow-clip relative shrink-0 w-full" data-node-id="34:442" data-name="Growth speed">
                <div className="[word-break:break-word] content-stretch flex font-['Inter:Medium'] font-medium gap-[8px] items-center leading-[1.35] not-italic overflow-clip relative shrink-0 text-[12px] w-full" data-node-id="34:443" data-name="Top">
                  <p className="flex-[1_0_0] min-w-px relative text-[color:var(--text\/primary,#f4f4f6)]" data-node-id="34:444">
                    Growth speed
                  </p>
                  <p className="relative shrink-0 text-[color:var(--text\/muted,#a1a1ae)] whitespace-nowrap" data-node-id="34:445">
                    95
                  </p>
                </div>
                <SharedProgressBar className="bg-[var(--bg\/surface-2,#22222e)] h-[6px] overflow-clip relative rounded-[3px] shrink-0 w-full" value="100" />
              </div>
              <div className="content-stretch flex flex-col gap-[5px] items-start overflow-clip relative shrink-0 w-full" data-node-id="34:448" data-name="Short-video traction">
                <div className="[word-break:break-word] content-stretch flex font-['Inter:Medium'] font-medium gap-[8px] items-center leading-[1.35] not-italic overflow-clip relative shrink-0 text-[12px] w-full" data-node-id="34:449" data-name="Top">
                  <p className="flex-[1_0_0] min-w-px relative text-[color:var(--text\/primary,#f4f4f6)]" data-node-id="34:450">
                    Short-video traction
                  </p>
                  <p className="relative shrink-0 text-[color:var(--text\/muted,#a1a1ae)] whitespace-nowrap" data-node-id="34:451">
                    98
                  </p>
                </div>
                <SharedProgressBar className="bg-[var(--bg\/surface-2,#22222e)] h-[6px] overflow-clip relative rounded-[3px] shrink-0 w-full" value="100" />
              </div>
              <div className="content-stretch flex flex-col gap-[5px] items-start overflow-clip relative shrink-0 w-full" data-node-id="34:454" data-name="Release cadence">
                <div className="[word-break:break-word] content-stretch flex font-['Inter:Medium'] font-medium gap-[8px] items-center leading-[1.35] not-italic overflow-clip relative shrink-0 text-[12px] w-full" data-node-id="34:455" data-name="Top">
                  <p className="flex-[1_0_0] min-w-px relative text-[color:var(--text\/primary,#f4f4f6)]" data-node-id="34:456">
                    Release cadence
                  </p>
                  <p className="relative shrink-0 text-[color:var(--text\/muted,#a1a1ae)] whitespace-nowrap" data-node-id="34:457">
                    88
                  </p>
                </div>
                <SharedProgressBar className="bg-[var(--bg\/surface-2,#22222e)] h-[6px] overflow-clip relative rounded-[3px] shrink-0 w-full" value="90" />
              </div>
              <div className="content-stretch flex flex-col gap-[5px] items-start overflow-clip relative shrink-0 w-full" data-node-id="34:460" data-name="Engagement ratio">
                <div className="[word-break:break-word] content-stretch flex font-['Inter:Medium'] font-medium gap-[8px] items-center leading-[1.35] not-italic overflow-clip relative shrink-0 text-[12px] w-full" data-node-id="34:461" data-name="Top">
                  <p className="flex-[1_0_0] min-w-px relative text-[color:var(--text\/primary,#f4f4f6)]" data-node-id="34:462">
                    Engagement ratio
                  </p>
                  <p className="relative shrink-0 text-[color:var(--text\/muted,#a1a1ae)] whitespace-nowrap" data-node-id="34:463">
                    76
                  </p>
                </div>
                <SharedProgressBar className="bg-[var(--bg\/surface-2,#22222e)] h-[6px] overflow-clip relative rounded-[3px] shrink-0 w-full" />
              </div>
              <div className="content-stretch flex flex-col gap-[5px] items-start overflow-clip relative shrink-0 w-full" data-node-id="34:466" data-name="Cross-platform">
                <div className="[word-break:break-word] content-stretch flex font-['Inter:Medium'] font-medium gap-[8px] items-center leading-[1.35] not-italic overflow-clip relative shrink-0 text-[12px] w-full" data-node-id="34:467" data-name="Top">
                  <p className="flex-[1_0_0] min-w-px relative text-[color:var(--text\/primary,#f4f4f6)]" data-node-id="34:468">
                    Cross-platform
                  </p>
                  <p className="relative shrink-0 text-[color:var(--text\/muted,#a1a1ae)] whitespace-nowrap" data-node-id="34:469">
                    81
                  </p>
                </div>
                <SharedProgressBar className="bg-[var(--bg\/surface-2,#22222e)] h-[6px] overflow-clip relative rounded-[3px] shrink-0 w-full" />
              </div>
              <div className="content-stretch flex flex-col gap-[5px] items-start overflow-clip relative shrink-0 w-full" data-node-id="34:472" data-name="Region fit">
                <div className="[word-break:break-word] content-stretch flex font-['Inter:Medium'] font-medium gap-[8px] items-center leading-[1.35] not-italic overflow-clip relative shrink-0 text-[12px] w-full" data-node-id="34:473" data-name="Top">
                  <p className="flex-[1_0_0] min-w-px relative text-[color:var(--text\/primary,#f4f4f6)]" data-node-id="34:474">
                    Region fit
                  </p>
                  <p className="relative shrink-0 text-[color:var(--text\/muted,#a1a1ae)] whitespace-nowrap" data-node-id="34:475">
                    100
                  </p>
                </div>
                <SharedProgressBar className="bg-[var(--bg\/surface-2,#22222e)] h-[6px] overflow-clip relative rounded-[3px] shrink-0 w-full" value="100" />
              </div>
              <div className="content-stretch flex flex-col gap-[5px] items-start overflow-clip relative shrink-0 w-full" data-node-id="34:478" data-name="Roster fit">
                <div className="[word-break:break-word] content-stretch flex font-['Inter:Medium'] font-medium gap-[8px] items-center leading-[1.35] not-italic overflow-clip relative shrink-0 text-[12px] w-full" data-node-id="34:479" data-name="Top">
                  <p className="flex-[1_0_0] min-w-px relative text-[color:var(--text\/primary,#f4f4f6)]" data-node-id="34:480">
                    Roster fit
                  </p>
                  <p className="relative shrink-0 text-[color:var(--text\/muted,#a1a1ae)] whitespace-nowrap" data-node-id="34:481">
                    90
                  </p>
                </div>
                <SharedProgressBar className="bg-[var(--bg\/surface-2,#22222e)] h-[6px] overflow-clip relative rounded-[3px] shrink-0 w-full" value="90" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

SUPER CRITICAL: The generated React+Tailwind code MUST be converted to match the target project's technology stack and styling system.
1. Analyze the target codebase to identify: technology stack, styling approach, component patterns, and design tokens
2. Convert React syntax to the target framework/library
3. Transform all Tailwind classes to the target styling system while preserving exact visual design
4. Follow the project's existing patterns and conventions
DO NOT install any Tailwind as a dependency unless the user instructs you to do so.


Node ids have been added to the code as data attributes, e.g. `data-node-id="1:2"`.

These styles are contained in the design: App/Overline: Font(family: "Inter", style: Semi Bold, size: 11, weight: 600, lineHeight: 1.2999999523162842, letterSpacing: 8), App/H3: Font(family: "Space Grotesk", style: Medium, size: 17, weight: 500, lineHeight: 1.25, letterSpacing: 0), App/Small strong: Font(family: "Inter", style: Semi Bold, size: 13, weight: 600, lineHeight: 1.399999976158142, letterSpacing: 0), App/Micro: Font(family: "Inter", style: Medium, size: 11, weight: 500, lineHeight: 1.2999999523162842, letterSpacing: 0), App/Caption: Font(family: "Inter", style: Medium, size: 12, weight: 500, lineHeight: 1.350000023841858, letterSpacing: 0), App/Display: Font(family: "Space Grotesk", style: Bold, size: 30, weight: 700, lineHeight: 1.100000023841858, letterSpacing: 0), App/Small: Font(family: "Inter", style: Regular, size: 13, weight: 400, lineHeight: 1.4500000476837158, letterSpacing: 0), App/KPI: Font(family: "Space Grotesk", style: Bold, size: 24, weight: 700, lineHeight: 1.100000023841858, letterSpacing: 0), App/H2: Font(family: "Space Grotesk", style: Bold, size: 20, weight: 700, lineHeight: 1.2000000476837158, letterSpacing: 0), App/Button: Font(family: "Inter", style: Bold, size: 14, weight: 700, lineHeight: 1.2000000476837158, letterSpacing: 0).

Component descriptions: The following components have usage descriptions or documentation links defined in Figma. These descriptions provide important context about the intended usage, best practices, and any constraints for each component. Follow these guidelines when implementing or using these components.

## Shared/KPI tile
**Node ID:** 2:17

KPI tile. Used by Management, Artist and Scout apps.

## Shared/Prospect row
**Node ID:** 33:224

Ranked unsigned artist: rank, avatar, name/meta, AI "why now" (desktop), growth, score. Used by Talent scout; Management "Talent pipeline" later.

## Shared/AI tag
**Node ID:** 33:160

Marks text written by the model. Computed facts get no tag (hackathon rule 9.2). Used by all label apps.

The generated code contains image and SVG URL constants, e.g. const image = `${assetPathPrefix}/<asset file name>`, where assetPathPrefix is declared once at the top of the code and every asset URL interpolates it. These URLs are temporary download sources and expire after 7 days. Download each asset into the project with curl -L, then replace its URL in the generated code with a reference to the downloaded asset. Never use the temporary URLs as runtime image sources.