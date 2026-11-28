import { DndContext, closestCenter, KeyboardSensor, PointerSensor, TouchSensor, useSensor, useSensors, DragOverlay } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { restrictToVerticalAxis } from './dndModifiers.js';
import { CSS } from '@dnd-kit/utilities';
import { useState } from 'react';

function Row({ id, children, disabled }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id, disabled });
  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.35 : 1 };
  const handle = (
    <button type="button" ref={setActivatorNodeRef} className="drag-handle" aria-label="Drag to reorder" title="Drag to reorder" {...attributes} {...listeners}>
      <i className="bi bi-grip-vertical" />
    </button>
  );
  return <div ref={setNodeRef} style={style}>{children({ handle, isDragging })}</div>;
}

/**
 * Drag-and-drop vertical list. `onReorder(newItems)` gets the reordered array;
 * callers persist it by sending the ids in order to the API's /reorder endpoint.
 * Keyboard: focus a handle, Space to lift, arrows to move, Space to drop.
 */
export default function SortableList({ items, getId = (x) => x.id, onReorder, children, disabled, className = 'sort-list' }) {
  const [activeId, setActiveId] = useState(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );
  const ids = items.map(getId);
  const active = activeId != null ? items.find((x) => getId(x) === activeId) : null;
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={[restrictToVerticalAxis]}
      onDragStart={(e) => setActiveId(e.active.id)}
      onDragCancel={() => setActiveId(null)}
      onDragEnd={({ active: a, over }) => {
        setActiveId(null);
        if (!over || a.id === over.id) return;
        onReorder(arrayMove(items, ids.indexOf(a.id), ids.indexOf(over.id)));
      }}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <div className={className}>
          {items.map((item, index) => (
            <Row key={getId(item)} id={getId(item)} disabled={disabled}>
              {(p) => children(item, { ...p, index })}
            </Row>
          ))}
        </div>
      </SortableContext>
      <DragOverlay>
        {active ? <div className="dragging-overlay">{children(active, { handle: <span className="drag-handle"><i className="bi bi-grip-vertical" /></span>, isDragging: true, overlay: true, index: items.indexOf(active) })}</div> : null}
      </DragOverlay>
    </DndContext>
  );
}
