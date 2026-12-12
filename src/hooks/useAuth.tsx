'use client'
import React, {useState, useContext, createContext, useCallback, useEffect} from "react";
import Cookie from 'js-cookie'
import axios from "axios";
import endpoints from "../services/api";
import { User } from "../../typings";
import { serialize } from "v8";
import state from "../valtio";
import { identifyFromUser } from "../lib/analytics/identifyUser";
import { resetPostHog } from "../lib/analytics/posthogClient";
import { signOut as nextAuthSignOut } from "next-auth/react";

const AuthContext = createContext<any>(null);

let profileInflight: Promise<any> | null = null;
let profileCache: { at: number; payload: any } | null = null;
const PROFILE_TTL_MS = 2000;

export function invalidateProfileCache() {
	profileCache = null;
	profileInflight = null;
}

export function ProviderAuth({ children }: any) {
    const auth = useProvideAuth()

    return <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
    return useContext(AuthContext)
}

function useProvideAuth() {
	const [user, setUser] = useState<User | null>(null);
	const [error, setError]=useState<String | null>(null);

	const fetchUser = async (options?: { force?: boolean }) => {
		try {
		  const token = Cookie.get('userToken');	

		  Cookie.set('userToken', token ? token : '', { expires: 5})
	
		  if (!token) return undefined;
		  if (!options?.force && profileCache && Date.now() - profileCache.at < PROFILE_TTL_MS) {
			setUser(profileCache.payload?.user || null)
			if (profileCache.payload?.user) identifyFromUser(profileCache.payload.user)
			return profileCache.payload
		  }
		  if (!options?.force && profileInflight) {
			const cached = await profileInflight
			setUser(cached?.user || null)
			if (cached?.user) identifyFromUser(cached.user)
			return cached
		  }
		  profileInflight = (async () => {
			const res = await fetch(endpoints.auth.profile, {
				method: 'GET',
				headers: {  
					'Content-Type': 'application/json',
					'Authorization': `Bearer ${token}`
				},
				})
			const payload = await res.json()
			profileCache = { at: Date.now(), payload }
			return payload
		  })()
		  try {
			const payload = await profileInflight
			setUser(payload.user)
			identifyFromUser(payload.user)
			return payload
		  } finally {
			profileInflight = null
		  }
		} catch (error) {
		  setUser(null);
		}
	  };

	useEffect(() => {
		if (user) identifyFromUser(user);
	}, [user]);

	const signIn = async (email: string, password: string) => {
		try {
			setError(null)
			const res = await fetch(endpoints.auth.login, {
				method: 'POST',
				headers: {  
				  'Content-Type': 'application/json',
				},
				body: JSON.stringify({ email, password }),
			  })

			const data = await res.json()

			const { login, token, message, error, validate } = data
			
			//get profile
			if(login) {
				Cookie.set('userToken', token, { expires: 5})
				const res = await fetch(endpoints.auth.profile, {
					method: 'GET',
					headers: {  
						'Content-Type': 'application/json',
						'Authorization': `Bearer ${token}`
					},
					})

				


				const user = await res.json()
				setUser(user.user)
				identifyFromUser(user.user)
				return {message:'Login Exitoso', type: 'success', user: user.user}
				
			}
			else if(message) return {message: message, type: 'error', validate}
			else return {message: error, type: 'error', validate};
			
		} catch (error: any) {
			setError(error.response.data.message)
			return {message: error.response.data.message, type: 'error'} 
		}
	};

	const signInPostRegister = async (token: string) => {
		try {
			setError(null)	
			Cookie.set('userToken', token, { expires: 5})
			const res = await fetch(endpoints.auth.profile, {
				method: 'GET',
				headers: {  
					'Content-Type': 'application/json',
					'Authorization': `Bearer ${token}`
				},
				})


			const user = await res.json()
			setUser(user.user)
			identifyFromUser(user.user)
			return {message:'Login Exitoso', type: 'success', user: user.user}
							
		} catch (error: any) {
			setError(error.response.data.message)
			return {message: error.response.data.message, type: 'error'} 
		}
	};

	const quickSignIn = async (email: string, password: string) => {
		try {
			setError(null)
			const res = await fetch(endpoints.auth.login, {
				method: 'POST',
				headers: {  
				  'Content-Type': 'application/json',
				},
				body: JSON.stringify({ email, password }),
			  })

			const data = await res.json()

			const { login, token, message, error } = data
			
			//get profile
			if(login) {
				Cookie.set('userToken', token, { expires: 5})
				const res = await fetch(endpoints.auth.profile, {
					method: 'GET',
					headers: {  
						'Content-Type': 'application/json',
						'Authorization': `Bearer ${token}`
					},
					})


				const user = await res.json()
				setUser(user.user)
				identifyFromUser(user.user)
				return {message:'Login Exitoso', type: 'success'}
				
			}
			else if(message) return {message: message, type: 'error'} 
			else return {message: error, type: 'error'};
			
		} catch (error: any) {
			setError(error.response.data.message)
			return {message: error.response.data.message, type: 'error'} 
		}
	};

	const signOut = () => {
		invalidateProfileCache();
		Cookie.remove('userToken');
		setUser(null);
		resetPostHog();
		nextAuthSignOut({ redirect: false }).catch(() => {});
	};

	const setUserBack = (user: User) => {
		setUser(user)
	}

	const resetPassword = async (pass: string, conPass: string, token: string) => {
		try {	
			const res = await fetch(endpoints.auth.resetPassword(token), {
				method: 'PUT',
				headers: {  
				  'Content-Type': 'application/json',
				  'Authorization': `Bearer ${token}`
				},
				body: JSON.stringify({ password: pass, conPassword: conPass, token: token }),
			  })

			const data = await res.json()
			// signOut()
			setUser(data.user)
			return data
		} catch (error) {
		  setUser(null);
		}
	  };
	
	  const forgetPasswordSend = async (email: string, captcha: string) => {
		try {	
			const res = await fetch(endpoints.auth.resetPasswordSend, {
				method: 'POST',
				headers: {  
				  'Content-Type': 'application/json',
				},
				body: JSON.stringify({ email, captcha }),
			  })

			const data = await res.json()
			return data
		} catch (error) {
		  setUser(null);
		}
	  };

	  const forgetPasswordSendNoCaptcha = async (email: string) => {
		try {	
			const res = await fetch(endpoints.auth.resetPasswordSendNoCaptcha, {
				method: 'POST',
				headers: {  
				  'Content-Type': 'application/json',
				},
				body: JSON.stringify({ email }),
			  })

			const data = await res.json()
			return data
		} catch (error) {
		  setUser(null);
		}
	  };



	  const resetPasswordSendMailchamp = async (email: string) => {
		try {	
			const res = await fetch('/api/auth/resetPasswordMailChamp', {
				method: 'POST',
				headers: {
				  'Content-Type': 'application/json',
				},
				body: JSON.stringify({ email }),
			  });
		  
			  const data = await res.json();
			  return data;
		} catch (error) {
		  setUser(null);
		}
	  };


	  const resetMailSend = async (email: string) => {
		try {	
			const res = await fetch(endpoints.auth.resetMailSend, {
				method: 'POST',
				headers: {  
				  'Content-Type': 'application/json',
				},
				body: JSON.stringify({ email }),
			  })

			const data = await res.json()
			return data
		} catch (error) {
		  setUser(null);
		}
	  };

	const resetMail = async (email: string, token: string) => {
		try {	
			const res = await fetch(endpoints.auth.resetMail(token), {
				method: 'PUT',
				headers: {  
				  'Content-Type': 'application/json',
				},
				body: JSON.stringify({ email }),
			  })

			const data = await res.json()
			signOut()
			setUser(null)
			return data
		} catch (error) {
		  setUser(null);
		}
	  };



	  const newSub = async (idUser: string, planId: string) => {
		if(!idUser) return
		try {	
			const res = await fetch(endpoints.payments.createSub, {
				method: 'PUT',
				headers: {  
				  'Content-Type': 'application/json',
				},
				body: JSON.stringify({ idUser, planId }),
			  })

			const data = await res.json()
			setUser(data)
			return data
		} catch (error) {
			return error
		}
	  };

	  const cancelSub = async (planId: string, subscriptionId: string, id: string, message: string) => {
		try {
			const res = await fetch(endpoints.payments.cancelSubscription(subscriptionId), {
				method: 'PUT',
				headers: {  
				  'Content-Type': 'application/json',
				   accept: '*/*',
				},
				body: JSON.stringify({ subscriptionId, planId, id, message }),
			  })

			const data = await res.json();
			
			setUser(data.user);
			return data
		} catch (error) {
		}
	  };


	  const newMembership = async (idUser: string, paymentToken:string) => {
		if(!idUser) return
		try {	
			const res = await fetch(endpoints.payments.createMembership, {
				method: 'PUT',
				headers: {  
				  'Content-Type': 'application/json',
				},
				body: JSON.stringify({ idUser, paymentToken }),
			  })

			const data = await res.json()
			setUser(data.user)
			return data
		} catch (error) {
			return error
		}
	  };

	  const newProductUser = async (idUser: string, paymentToken:string, productId: string) => {
		if(!idUser) return
		try {	
			const res = await fetch(endpoints.payments.createProductUser, {
				method: 'PUT',
				headers: {  
				  'Content-Type': 'application/json',
				},
				body: JSON.stringify({ idUser, paymentToken, productId }),
			  })

			const data = await res.json()
			setUser(data.user)
			return data;
		} catch (error) {
			return error
		}
	  };

	return {
		user,
		error,
		setError,
		signIn,
		signInPostRegister,
		signOut,
		fetchUser,
		setUserBack,
		resetPassword,
		resetMail,
		resetMailSend,
		forgetPasswordSend,
		forgetPasswordSendNoCaptcha,
		resetPasswordSendMailchamp,
		newSub,
		cancelSub,
		newMembership,
		newProductUser
	  };
}