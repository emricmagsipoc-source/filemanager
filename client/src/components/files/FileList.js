import React from 'react';
import { useFiles } from '../../hooks/useFiles';
import Icon from '../common/Icon';
import FileItem from './FileItem';

const COLUMNS = [
  { key: 'name', label: 'Name' },
  { key: 'updatedAt', label: 'Modified' },
  { key: 'size', label: 'Size' },
  { key: 'type', label: 'Type' },
];

export function FileList({ items, onRename, onMove, onDelete }) {
  const { sortBy, setSortBy, sortOrder, setSortOrder } = useFiles();

  const handleSort = (columnKey) => {
    if (sortBy === columnKey) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(columnKey);
      setSortOrder('asc');
    }
  };

  return (
    <div className="card vd-list-wrap">
      <table className="vd-file-table">
        <thead>
          <tr>
            {COLUMNS.map((col) => {
              const isActive = sortBy === col.key;
              return (
                <th key={col.key}>
                  <button
                    type="button"
                    className={`vd-th-sort ${isActive ? 'vd-th-sort--active' : ''}`}
                    onClick={() => handleSort(col.key)}
                  >
                    <span>{col.label}</span>
                    {isActive && (
                      <Icon
                        name={sortOrder === 'asc' ? 'arrow-up' : 'arrow-down'}
                        size={12}
                      />
                    )}
                  </button>
                </th>
              );
            })}
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <FileItem
              key={item.id}
              item={item}
              mode="list"
              onRename={onRename}
              onMove={onMove}
              onDelete={onDelete}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default FileList;
