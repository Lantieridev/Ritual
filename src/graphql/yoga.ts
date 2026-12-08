import { createYoga, type Plugin } from 'graphql-yoga'
import {
    GraphQLError,
    Kind,
    type ASTVisitor,
    type FragmentDefinitionNode,
    type SelectionSetNode,
    type ValidationContext,
} from 'graphql'
import { schema } from '@/src/graphql/schema'
import { createGraphQLContext } from '@/src/graphql/context'

export const MAX_QUERY_DEPTH = 8

function getMaxDepth(
    selectionSet: SelectionSetNode | undefined,
    getFragment: (name: string) => FragmentDefinitionNode | undefined,
    depth: number,
    visitedFragments: Set<string>
): number {
    if (!selectionSet) return depth

    let max = depth
    for (const selection of selectionSet.selections) {
        if (selection.kind === Kind.FIELD) {
            const fieldDepth = getMaxDepth(
                selection.selectionSet,
                getFragment,
                selection.selectionSet ? depth + 1 : depth,
                visitedFragments
            )
            if (fieldDepth > max) max = fieldDepth
        } else if (selection.kind === Kind.INLINE_FRAGMENT) {
            const fragDepth = getMaxDepth(
                selection.selectionSet,
                getFragment,
                depth,
                visitedFragments
            )
            if (fragDepth > max) max = fragDepth
        } else if (selection.kind === Kind.FRAGMENT_SPREAD) {
            const name = selection.name.value
            if (visitedFragments.has(name)) continue
            visitedFragments.add(name)
            const fragment = getFragment(name)
            if (fragment) {
                const fragDepth = getMaxDepth(
                    fragment.selectionSet,
                    getFragment,
                    depth,
                    visitedFragments
                )
                if (fragDepth > max) max = fragDepth
            }
            visitedFragments.delete(name)
        }
    }
    return max
}

export function createDepthLimitRule(maxDepth: number) {
    return function depthLimitRule(context: ValidationContext): ASTVisitor {
        return {
            OperationDefinition(node) {
                const depth = getMaxDepth(
                    node.selectionSet,
                    (name) => context.getFragment(name) ?? undefined,
                    1,
                    new Set()
                )
                if (depth > maxDepth) {
                    context.reportError(
                        new GraphQLError(`Query exceeds maximum depth of ${maxDepth}.`, {
                            nodes: [node],
                        })
                    )
                }
            },
        }
    }
}

export function noIntrospectionRule(context: ValidationContext): ASTVisitor {
    return {
        Field(node) {
            if (node.name.value === '__schema' || node.name.value === '__type') {
                context.reportError(
                    new GraphQLError('GraphQL introspection is disabled in production.', {
                        nodes: [node],
                    })
                )
            }
        },
    }
}

export function createRitualYoga(isProduction = process.env.NODE_ENV === 'production') {
    const hardeningPlugin: Plugin = {
        onValidate({ addValidationRule }) {
            addValidationRule(createDepthLimitRule(MAX_QUERY_DEPTH))
            if (isProduction) {
                addValidationRule(noIntrospectionRule)
            }
        },
    }

    return createYoga({
        schema,
        context: createGraphQLContext,
        graphqlEndpoint: '/api/graphql',
        fetchAPI: { Response },
        graphiql: !isProduction,
        maskedErrors: true,
        plugins: [hardeningPlugin],
    })
}

export const yoga = createRitualYoga()
