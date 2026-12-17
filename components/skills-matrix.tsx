"use client";

import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { skillGroups } from "@/lib/profile";

const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLocaleLowerCase("vi");

export function SkillsMatrix() {
  const [activeGroup, setActiveGroup] = useState("all");
  const [query, setQuery] = useState("");

  const filteredGroups = useMemo(() => {
    const q = normalize(query.trim());
    return skillGroups
      .filter((group) => activeGroup === "all" || group.id === activeGroup)
      .map((group) => ({
        ...group,
        items: group.items.filter(
          (item) => !q || normalize(`${item.name} ${item.context} ${group.title}`).includes(q)
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [activeGroup, query]);

  return (
    <div className="skills-matrix">
      <div className="skills-toolbar">
        <div className="skills-filter-pills" role="tablist" aria-label="Lọc nhóm kỹ năng">
          <button
            type="button"
            role="tab"
            aria-selected={activeGroup === "all"}
            data-active={activeGroup === "all"}
            className="skills-pill"
            onClick={() => setActiveGroup("all")}
          >
            Tất cả
          </button>
          {skillGroups.map((group) => (
            <button
              key={group.id}
              type="button"
              role="tab"
              aria-selected={activeGroup === group.id}
              data-active={activeGroup === group.id}
              className="skills-pill"
              onClick={() => setActiveGroup(group.id)}
            >
              {group.title}
            </button>
          ))}
        </div>

        <div className="skills-search">
          <Search size={15} aria-hidden="true" />
          <input
            type="text"
            aria-label="Tìm kỹ năng hoặc bài toán"
            placeholder="Tìm Redis, gRPC, Outbox…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {query && (
            <button type="button" aria-label="Xóa từ khóa" onClick={() => setQuery("")}>
              <X size={15} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {filteredGroups.length > 0 ? (
        <div className="skills-cards-grid">
          {filteredGroups.map((group) => (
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
      ) : (
        <div className="skills-empty">
          <p>Không tìm thấy kỹ năng khớp với &ldquo;{query}&rdquo;.</p>
          <button
            type="button"
            className="spatial-btn-secondary mt-3"
            onClick={() => {
              setQuery("");
              setActiveGroup("all");
            }}
          >
            Xem tất cả kỹ năng
          </button>
        </div>
      )}
    </div>
  );
}
