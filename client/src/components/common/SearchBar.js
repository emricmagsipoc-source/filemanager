import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useFiles } from '../../hooks/useFiles';
import { useDebounce } from '../../hooks/useDebounce';
import { PAGES } from '../../utils/constants';
import Icon from './Icon';

export function SearchBar() {
  const { isAuthenticated } = useAuth();
  const { searchQuery, setSearchQuery, setCurrentPage } = useFiles();
  const [inputValue, setInputValue] = useState(searchQuery);
  const debouncedValue = useDebounce(inputValue, 200);
  const isDirtyRef = useRef(false);

  // Sync external clears/changes (e.g. Clear Search banner, breadcrumbs, or Sidebar navigation)
  useEffect(() => {
    isDirtyRef.current = false;
    setInputValue(searchQuery);
  }, [searchQuery]);

  // Apply debounced search only when initiated by user typing
  useEffect(() => {
    if (!isDirtyRef.current) return;
    isDirtyRef.current = false;
    setSearchQuery(debouncedValue);
    if (debouncedValue.trim()) {
      setCurrentPage(PAGES.FILES);
    }
  }, [debouncedValue, setSearchQuery, setCurrentPage]);

  const handleChange = (event) => {
    isDirtyRef.current = true;
    setInputValue(event.target.value);
  };

  const handleClear = () => {
    isDirtyRef.current = false;
    setInputValue('');
    setSearchQuery('');
  };

  return (
    <div className="vd-searchbar">
      <Icon name="search" size={16} className="vd-searchbar__icon" />
      <input
        type="search"
        className="vd-searchbar__input"
        placeholder={isAuthenticated ? 'Search files…' : 'Sign in to search…'}
        aria-label="Search files and folders"
        disabled={!isAuthenticated}
        value={isAuthenticated ? inputValue : ''}
        onChange={handleChange}
      />
      {isAuthenticated && inputValue && (
        <button
          type="button"
          className="vd-searchbar__clear"
          onClick={handleClear}
          aria-label="Clear search"
        >
          <Icon name="x" size={14} />
        </button>
      )}
    </div>
  );
}

export default SearchBar;
