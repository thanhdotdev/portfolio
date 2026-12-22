import { skillGroups } from "@/lib/profile";

export function SkillsMatrix() {
  return (
    <div className="skills-cards-grid">
      {skillGroups.map((group, index) => (
        <div className="skills-domain-card" key={group.id}>
          <div className="skills-domain-head">
            <h3>{group.title}</h3>
            <span className="skills-domain-index tabular" aria-hidden="true">
              {String(index + 1).padStart(2, "0")}
            </span>
          </div>
          <ul className="skills-chip-list">
            {group.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
