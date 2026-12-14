import React from 'react';
import FileItem from './FileItem';

export function FileGrid({ items, onRename, onMove, onDelete }) {
  return (
    <div className="vd-file-grid">
      {items.map((item) => (
        <FileItem
          key={item.id}
          item={item}
          mode="grid"
          onRename={onRename}
          onMove={onMove}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}

export default FileGrid;
