import { skillGroups } from "@/lib/profile";

export function SkillsMatrix() {
  return (
    <div className="skills-cards-grid">
      {skillGroups.map((group) => (
        <div className="skills-domain-card" key={group.id}>
          <h3>{group.title}</h3>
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
