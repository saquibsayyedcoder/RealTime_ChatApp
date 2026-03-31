// ✅ frontend/src/components/Sidebar.jsx - PRODUCTION READY
import { useEffect, useState, useMemo } from 'react';
import { useChatStore } from '../store/useChatStore';
import { useAuthStore } from '../store/useAuthStore';
import SidebarSkeleton from './skeletons/SidebarSkeleton';
import { Users } from 'lucide-react';

const Sidebar = () => {
  const { 
    getUsers, 
    users, 
    selectedUser, 
    setSelectedUser, 
    isUsersLoading,
    chatError 
  } = useChatStore();
  
  const { 
    authUser, 
    isCheckingAuth, 
    onlineUsers,
    checkAuth 
  } = useAuthStore();
  
  const [showOnlineOnly, setShowOnlineOnly] = useState(false);
  const [hasLoadedUsers, setHasLoadedUsers] = useState(false);

  // ✅ ONLY fetch users AFTER auth is complete AND user exists
  useEffect(() => {
    // Wait for auth check to complete
    if (isCheckingAuth) {
      return;
    }
    
    // Only fetch if user is authenticated
    if (!authUser?._id) {
      if (import.meta.env.DEV) {
        console.log('⏳ Sidebar: waiting for authentication');
      }
      return;
    }
    
    // Prevent duplicate fetches
    if (hasLoadedUsers) {
      return;
    }
    
    // Fetch users now that we're authenticated
    getUsers();
    setHasLoadedUsers(true);
    
  }, [authUser?._id, isCheckingAuth, hasLoadedUsers, getUsers]);

  // ✅ Re-fetch users when coming back online (optional enhancement)
  useEffect(() => {
    if (authUser?._id && hasLoadedUsers) {
      // Optional: refresh users list periodically
      const interval = setInterval(() => {
        getUsers();
      }, 60000); // Every 60 seconds
      
      return () => clearInterval(interval);
    }
  }, [authUser?._id, hasLoadedUsers, getUsers]);

  // ✅ Filter users based on online status
  const filteredUsers = useMemo(() => {
    if (showOnlineOnly) {
      return users.filter((user) => 
        onlineUsers.includes(user._id) && user._id !== authUser?._id
      );
    }
    // ✅ Exclude current user from list
    return users.filter((user) => user._id !== authUser?._id);
  }, [users, onlineUsers, showOnlineOnly, authUser?._id]);

  // ✅ Show skeleton while checking auth OR loading users (first load)
  if (isCheckingAuth || (isUsersLoading && users.length === 0)) {
    return <SidebarSkeleton />;
  }

  // ✅ Show login prompt if not authenticated
  if (!authUser) {
    return (
      <aside className="h-full w-20 lg:w-72 border-r border-base-300 flex flex-col items-center justify-center p-4">
        <Users className="size-8 text-base-content/40 mb-2" />
        <p className="text-sm text-center text-base-content/60 hidden lg:block">
          Please login to see contacts
        </p>
      </aside>
    );
  }

  return (
    <aside className="h-full w-20 lg:w-72 border-r border-base-300 flex flex-col transition-all duration-200">
      <div className="border-b border-base-300 w-full p-5">
        <div className="flex items-center gap-2">
          <Users className="size-6" />
          <span className="font-medium hidden lg:block">Contacts</span>
        </div>
        
        {/* Online filter toggle */}
        <div className="mt-3 hidden lg:flex items-center gap-2">
          <label className="cursor-pointer flex items-center gap-2">
            <input
              type="checkbox"
              checked={showOnlineOnly}
              onChange={(e) => setShowOnlineOnly(e.target.checked)}
              className="checkbox checkbox-sm"
              disabled={isUsersLoading}
            />
            <span className="text-sm">Show online only</span>
          </label>
          <span className="text-xs text-zinc-500">
            ({onlineUsers.filter(id => id !== authUser._id).length} online)
          </span>
        </div>
      </div>

      {/* Error state */}
      {chatError && !isUsersLoading && (
        <div className="p-4 text-center text-sm text-error hidden lg:block">
          {chatError}
          <button 
            onClick={() => {
              useChatStore.getState().clearChatError();
              getUsers();
            }}
            className="block mx-auto mt-2 link link-primary"
          >
            Retry
          </button>
        </div>
      )}

      {/* Users list */}
      <div className="overflow-y-auto w-full py-3 flex-1">
        {filteredUsers.length > 0 ? (
          filteredUsers.map((user) => (
            <button
              key={user._id}
              onClick={() => setSelectedUser(user)}
              className={`
                w-full p-3 flex items-center gap-3
                hover:bg-base-300 transition-colors
                ${selectedUser?._id === user._id ? 'bg-base-300 ring-1 ring-base-300' : ''}
              `}
              disabled={isUsersLoading}
            >
              <div className="relative mx-auto lg:mx-0">
                <img
                  src={user.profilePic || '/avatar.png'}
                  alt={user.fullName}
                  className="size-12 object-cover rounded-full"
                  onError={(e) => {
                    e.target.src = '/avatar.png';
                  }}
                />
                {onlineUsers.includes(user._id) && (
                  <span
                    className="absolute bottom-0 right-0 size-3 bg-green-500 
                    rounded-full ring-2 ring-zinc-900"
                  />
                )}
              </div>

              {/* User info - only visible on larger screens */}
              <div className="hidden lg:block text-left min-w-0">
                <div className="font-medium truncate">{user.fullName}</div>
                <div className="text-sm text-zinc-400">
                  {onlineUsers.includes(user._id) ? 'Online' : 'Offline'}
                </div>
              </div>
            </button>
          ))
        ) : (
          <div className="text-center text-zinc-500 py-4 px-2">
            {showOnlineOnly 
              ? 'No users online' 
              : hasLoadedUsers 
                ? 'No contacts found' 
                : 'Loading contacts...'}
          </div>
        )}
      </div>
    </aside>
  );
};

export default Sidebar;