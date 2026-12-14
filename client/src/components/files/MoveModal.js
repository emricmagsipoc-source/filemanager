import React, { useEffect, useMemo, useState } from 'react';
import { useFiles } from '../../hooks/useFiles';
import { isDescendantOrSelf } from '../../utils/fileHelpers';
import Button from '../common/Button';
import Icon from '../common/Icon';
import Modal from '../common/Modal';

export function MoveModal({ item, isOpen, onClose }) {
  const { activeItems, moveItem } = useFiles();
  const [selectedFolderId, setSelectedFolderId] = useState(null);

  useEffect(() => {
    if (isOpen && item) {
      setSelectedFolderId(item.parentId || null);
    }
  }, [isOpen, item]);

  const folderOptions = useMemo(() => {
    const folders = activeItems.filter((i) => i.type === 'folder');
    const childrenByParent = new Map();
    folders.forEach((folder) => {
      const key = folder.parentId || null;
      if (!childrenByParent.has(key)) childrenByParent.set(key, []);
      childrenByParent.get(key).push(folder);
    });

    const ordered = [];
    const visit = (parentId, depth) => {
      const list = (childrenByParent.get(parentId) || []).sort((a, b) =>
        a.name.localeCompare(b.name)
      );
      list.forEach((folder) => {
        ordered.push({ folder, depth });
        visit(folder.id, depth + 1);
      });
    };
    visit(null, 1);
    return ordered;
  }, [activeItems]);

  if (!item) return null;

  const handleConfirm = () => {
    const ok = moveItem(item.id, selectedFolderId);
    if (ok) onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Move "${item.name}"`}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={handleConfirm}>
            Move Here
          </Button>
        </>
      }
    >
      <div className="vd-move-list" role="listbox" aria-label="Destination folders">
        <button
          type="button"
          role="option"
          aria-selected={selectedFolderId === null}
          className={`vd-move-option ${
            selectedFolderId === null ? 'vd-move-option--selected' : ''
          }`}
          onClick={() => setSelectedFolderId(null)}
        >
          <span className="flex items-center gap-2">
            <Icon name="home" size={16} />
            <span>My Files (Root)</span>
          </span>
          {selectedFolderId === null && <Icon name="check" size={15} />}
        </button>

        {folderOptions.map(({ folder, depth }) => {
          const disabled =
            item.type === 'folder' && isDescendantOrSelf(activeItems, item.id, folder.id);
          const isSelected = selectedFolderId === folder.id;

          return (
            <button
              key={folder.id}
              type="button"
              role="option"
              aria-selected={isSelected}
              disabled={disabled}
              className={`vd-move-option ${isSelected ? 'vd-move-option--selected' : ''}`}
              style={{ paddingLeft: `${12 + depth * 16}px` }}
              onClick={() => setSelectedFolderId(folder.id)}
            >
              <span className="flex items-center gap-2 truncate">
                <Icon name="folder" size={16} filled />
                <span className="truncate">{folder.name}</span>
              </span>
              {isSelected && <Icon name="check" size={15} />}
            </button>
          );
        })}
      </div>
    </Modal>
  );
}

export default MoveModal;
