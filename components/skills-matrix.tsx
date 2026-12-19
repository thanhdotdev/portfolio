import { skillGroups } from "@/lib/profile";

export function SkillsMatrix() {
  return (
    <div className="skills-cards-grid">
      {skillGroups.map((group) => (
        <div className="skills-domain-card" key={group.id}>
          <h3>{group.title}</h3>
          <ul className="skills-detail-list">
            {group.items.map((item) => (
              <li key={item.name}>
                <strong>{item.name}</strong>
                <span>{item.context}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
